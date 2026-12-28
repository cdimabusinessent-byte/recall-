import "server-only";
import { decryptSecret } from "@/lib/crypto";

export type AiProvider = "openai" | "anthropic" | "google" | "ollama" | "custom" | "neon";

export type AiConfig = {
  provider: AiProvider;
  model: string;
  apiKey: string;
  baseUrl?: string;
};

export type AiUser = {
  aiProvider: string;
  aiModel: string | null;
  aiApiKey: string | null;
  aiBaseUrl: string | null;
};

const DEFAULTS: Record<AiProvider, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
  google: "gemini-2.0-flash",
  ollama: "llama3.2",
  custom: "gpt-4o-mini",
  neon: "gpt-5-mini",
};

export function resolveAi(user?: AiUser | null): AiConfig | null {
  if (user && user.aiProvider !== "auto") {
    const provider = user.aiProvider as AiProvider;
    if (!Object.keys(DEFAULTS).includes(provider)) return null;
    if (provider === "neon") {
      const token = process.env.NEON_AI_GATEWAY_TOKEN;
      const base = process.env.NEON_AI_GATEWAY_BASE_URL;
      if (!token || !base) return null;
      return { provider, model: user.aiModel || DEFAULTS.neon, apiKey: token, baseUrl: base };
    }
    const decryptedKey = decryptSecret(user.aiApiKey);
    if (provider !== "ollama" && !decryptedKey) return null;
    return {
      provider,
      model: user.aiModel || DEFAULTS[provider],
      apiKey: decryptedKey || "",
      baseUrl: user.aiBaseUrl || undefined,
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return { provider: "openai", model: DEFAULTS.openai, apiKey: process.env.OPENAI_API_KEY };
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return { provider: "anthropic", model: DEFAULTS.anthropic, apiKey: process.env.ANTHROPIC_API_KEY };
  }
  if (process.env.GOOGLE_API_KEY) {
    return { provider: "google", model: DEFAULTS.google, apiKey: process.env.GOOGLE_API_KEY };
  }
  // The Neon AI Gateway is opt-in: choose it in Settings. It needs credits before any model answers.
  return null;
}

export function providerLabel(config: AiConfig | null) {
  if (!config) return "Local mode";
  const name = config.provider === "neon" ? "Neon AI Gateway" : config.provider;
  return `${name} · ${config.model}`;
}

type ChatMessage = { role: "user" | "assistant"; content: string };

async function request(url: string, init: RequestInit, attempts = 2) {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(90_000) });
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`AI provider returned ${response.status}: ${body.slice(0, 300)}`);
      }
      return response;
    } catch (error) {
      lastError = error;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
  console.warn("[ai] request failed", lastError);
  throw lastError instanceof Error ? lastError : new Error("AI request failed");
}

function normalizeBase(url: string | undefined, fallback: string) {
  const base = (url || fallback).replace(/\/+$/, "");
  return base;
}

function jsonBody(config: AiConfig, system: string, messages: ChatMessage[], json: boolean) {
  if (config.provider === "anthropic") {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    };
    return {
      url: `${normalizeBase(config.baseUrl, "https://api.anthropic.com")}/v1/messages`,
      headers,
      body: {
        model: config.model,
        max_tokens: 4096,
        system,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      },
    };
  }
  if (config.provider === "google") {
    const headers: Record<string, string> = { "content-type": "application/json" };
    return {
      url: `${normalizeBase(config.baseUrl, "https://generativelanguage.googleapis.com")}/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`,
      headers,
      body: {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: 0.4,
          ...(json ? { responseMimeType: "application/json" } : {}),
        },
      },
    };
  }
  const base =
    config.provider === "ollama"
      ? normalizeBase(config.baseUrl || process.env.OLLAMA_BASE_URL, "http://127.0.0.1:11434")
      : config.provider === "custom"
        ? normalizeBase(config.baseUrl, "https://api.openai.com")
        : normalizeBase(config.baseUrl, "https://api.openai.com");
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (config.apiKey) headers.authorization = `Bearer ${config.apiKey}`;
  return {
    url: config.provider === "ollama" ? `${base}/api/chat` : `${base}/v1/chat/completions`,
    headers,
    body:
      config.provider === "ollama"
        ? {
            model: config.model,
            stream: false,
            options: { temperature: 0.4 },
            messages: [{ role: "system", content: system }, ...messages],
          }
        : {
            model: config.model,
            temperature: 0.4,
            ...(json ? { response_format: { type: "json_object" } } : {}),
            messages: [{ role: "system", content: system }, ...messages],
          },
  };
}

function readJsonContent(provider: AiProvider, data: unknown): string {
  const value = data as Record<string, any>;
  if (provider === "anthropic") return value?.content?.[0]?.text ?? "";
  if (provider === "google") return value?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (provider === "ollama") return value?.message?.content ?? "";
  return value?.choices?.[0]?.message?.content ?? "";
}

function parseJsonLoose<T>(raw: string): T | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    return null;
  }
}

export async function aiJson<T>(
  config: AiConfig,
  system: string,
  prompt: string,
  options: { history?: ChatMessage[]; maxRetries?: number } = {},
): Promise<T | null> {
  const messages = [...(options.history ?? []), { role: "user" as const, content: prompt }];
  const { url, headers, body } = jsonBody(config, system, messages, true);
  const attempts = options.maxRetries ?? 2;
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await request(url, { method: "POST", headers, body: JSON.stringify(body) }, 1);
      const data = await response.json();
      const parsed = parseJsonLoose<T>(readJsonContent(config.provider, data));
      if (parsed) return parsed;
    } catch (error) {
      if (i === attempts - 1) {
        console.warn("[ai] json generation failed", error);
        return null;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  return null;
}

function parseSseLine(line: string) {
  if (!line.startsWith("data:")) return null;
  const payload = line.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

export async function* aiStream(
  config: AiConfig,
  system: string,
  messages: ChatMessage[],
): AsyncGenerator<string> {
  const { url, headers, body } = jsonBody(config, system, messages, false);

  if (config.provider === "anthropic") {
    const streamRes = await request(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...(body as object), stream: true }),
    });
    for await (const line of readLines(streamRes)) {
      const data = parseSseLine(line);
      const text = data?.delta?.text;
      if (typeof text === "string" && text) yield text;
    }
    return;
  }

  if (config.provider === "google") {
    const streamUrl = url.replace(":generateContent", ":streamGenerateContent") + "&alt=sse";
    const streamRes = await request(streamUrl, { method: "POST", headers, body: JSON.stringify(body) });
    for await (const line of readLines(streamRes)) {
      const data = parseSseLine(line);
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text === "string" && text) yield text;
    }
    return;
  }

  if (config.provider === "ollama") {
    const streamRes = await request(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...(body as object), stream: true }),
    });
    for await (const line of readLines(streamRes)) {
      try {
        const data = JSON.parse(line);
        if (data?.message?.content) yield data.message.content;
      } catch {
        // ignore keep-alive lines
      }
    }
    return;
  }

  const streamRes = await request(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...(body as object), stream: true }),
  });
  for await (const line of readLines(streamRes)) {
    const data = parseSseLine(line);
    const text = data?.choices?.[0]?.delta?.content;
    if (typeof text === "string" && text) yield text;
  }
}

async function* readLines(response: Response): AsyncGenerator<string> {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed) yield trimmed;
    }
  }
  if (buffer.trim()) yield buffer.trim();
}
