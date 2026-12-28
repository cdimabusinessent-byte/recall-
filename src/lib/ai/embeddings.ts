import "server-only";

export type EmbeddingConfig = { apiKey: string; baseUrl?: string; model: string };

export function resolveEmbeddingConfig(): EmbeddingConfig | null {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  return { apiKey: key, model: "text-embedding-3-small", baseUrl: process.env.OPENAI_BASE_URL };
}

export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  const config = resolveEmbeddingConfig();
  if (!config || texts.length === 0) return null;
  try {
    const base = (config.baseUrl || "https://api.openai.com").replace(/\/+$/, "");
    const response = await fetch(`${base}/v1/embeddings`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({ model: config.model, input: texts }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { data?: { embedding: number[] }[] };
    if (!data.data || data.data.length !== texts.length) return null;
    return data.data.map((d) => d.embedding);
  } catch {
    return null;
  }
}

export function toVectorLiteral(values: number[]): string {
  return `[${values.join(",")}]`;
}