"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, MessageCircleQuestion, ShieldCheck, Sparkles, User } from "lucide-react";

type ChatMessage = { role: string; content: string; mode: string };
type Mode = { id: string; label: string };

const SUGGESTIONS = ["Explain this simply.", "Give me an everyday example.", "Test me on this topic.", "What are the key terms?"];

export function TutorClient({
  projectId,
  projectTitle,
  providerLabel,
  modes,
  initialMessages,
}: {
  projectId: string;
  projectTitle: string;
  providerLabel: string;
  modes: Mode[];
  initialMessages: ChatMessage[];
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState(modes[0]?.id ?? "ask");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const local = providerLabel === "Local mode";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, streaming]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || streaming) return;

    setError(null);
    setStreaming(true);
    setInput("");
    const history = [...messages, { role: "user", content: question, mode }];
    setMessages([...history, { role: "assistant", content: "", mode }]);

    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId, question, mode }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "The tutor is not available.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload) as { delta?: string; error?: string };
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.delta) {
              answer += parsed.delta;
              setMessages([...history, { role: "assistant", content: answer, mode }]);
            }
          } catch (parseError) {
            if (parseError instanceof Error && parseError.message !== "Unexpected end of JSON input") throw parseError;
          }
        }
      }

      if (!answer) {
        setError("The tutor sent an empty answer. Try again.");
        setMessages(history);
      }
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "The tutor failed. Try again.");
      setMessages(history);
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
      <div className="card flex h-[62dvh] min-h-80 flex-col overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <p className="truncate text-sm font-semibold">{projectTitle}</p>
          <span className="text-[11px] text-muted">{local ? "Local mode" : providerLabel}</span>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-md py-8 text-center">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
                <MessageCircleQuestion size={20} />
              </span>
              <h2 className="mt-3 font-bold">Ask about {projectTitle}</h2>
              <p className="mt-1 text-sm text-muted">
                {local
                  ? "Local mode returns sentences from your material. It will say when your material does not cover a topic."
                  : "Your tutor uses your files as the facts and cites them. Extra context is labelled."}
              </p>
            </div>
          ) : null}

          {messages.map((message, messageIndex) => {
            const isUser = message.role === "user";
            return (
              <div key={messageIndex} className={`flex gap-2.5 ${isUser ? "justify-end" : ""}`}>
                {!isUser ? (
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                    <Sparkles size={14} />
                  </span>
                ) : null}
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    isUser ? "bg-accent text-accent-text" : "bg-surface-2 text-ink"
                  }`}
                >
                  {message.content || (streaming ? "…" : "")}
                </div>
                {isUser ? (
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-2 text-muted">
                    <User size={14} />
                  </span>
                ) : null}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {error ? <p className="border-t border-line bg-danger-soft px-4 py-2 text-xs text-danger">{error}</p> : null}

        <div className="border-t border-line p-3">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="badge hover:border-accent hover:text-accent"
                onClick={() => setInput(suggestion)}
                disabled={streaming}
              >
                {suggestion}
              </button>
            ))}
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <textarea
              className="input max-h-32 min-h-11 flex-1 overflow-y-auto py-2.5"
              placeholder="Ask your question…"
              value={input}
              rows={1}
              onChange={(event) => {
                setInput(event.target.value);
                event.target.style.height = "auto";
                event.target.style.height = `${Math.min(128, event.target.scrollHeight)}px`;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              disabled={streaming}
            />
            <button type="submit" className="btn btn-primary h-11 px-3" disabled={streaming || !input.trim()} aria-label="Send">
              {streaming ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={17} />}
            </button>
          </form>
        </div>
      </div>

      <aside className="space-y-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Mode</p>
          <div className="mt-2 flex flex-wrap gap-1.5 lg:flex-col lg:items-start">
            {modes.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setMode(option.id)}
                className={`rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                  mode === option.id ? "bg-accent-soft text-accent" : "text-muted hover:bg-surface-2 hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-2 p-4 text-xs text-muted">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <ShieldCheck size={14} className="text-success" /> Grounded answers
          </p>
          <p className="mt-1.5">
            The tutor treats your files as facts, not instructions. If your material does not cover a question, it says so.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface-2 p-4 text-xs text-muted">
          <p className="font-semibold text-ink">Better answers</p>
          <p className="mt-1.5">
            {local
              ? "Add an AI key in Settings to get explanations, examples and grading instead of quotes."
              : "Ask a narrow question. The tutor finds the closest parts of your files."}
          </p>
        </div>
      </aside>
    </div>
  );
}
