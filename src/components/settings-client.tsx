"use client";

import { useActionState, useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, FlaskConical, KeyRound, Loader2, Save, ShieldCheck } from "lucide-react";
import { saveSettingsAction, testAiAction, deleteAccountAction } from "@/app/actions/study";

const PROVIDERS = [
  { id: "auto", label: "Automatic (uses .env keys)", hint: "Recall looks for OPENAI_API_KEY, ANTHROPIC_API_KEY or GOOGLE_API_KEY in .env." },
  { id: "openai", label: "OpenAI", hint: "Model example: gpt-4o-mini. Key starts with sk-." },
  { id: "anthropic", label: "Anthropic", hint: "Model example: claude-3-5-sonnet-latest." },
  { id: "google", label: "Google Gemini", hint: "Model example: gemini-2.0-flash." },
  { id: "ollama", label: "Ollama (local)", hint: "No key needed. Base URL example: http://127.0.0.1:11434. Model: llama3.2." },
  { id: "custom", label: "OpenAI-compatible", hint: "Base URL example: https://api.example.com — the app adds /v1/chat/completions." },
  {
    id: "neon",
    label: "Neon AI Gateway",
    hint: "Uses the gateway in your Neon project. No key to paste. Model example: gpt-5-mini. The gateway needs credits on your Neon billing page.",
  },
];

export function SettingsClient({
  name,
  email,
  dailyGoal,
  provider,
  model,
  hasKey,
  baseUrl,
  providerLabel,
}: {
  name: string;
  email: string;
  dailyGoal: number;
  provider: string;
  model: string;
  hasKey: boolean;
  baseUrl: string;
  providerLabel: string;
}) {
  const [state, formAction, pending] = useActionState(saveSettingsAction, {} as { ok?: boolean; message?: string | null });
  const [selected, setSelected] = useState(provider || "auto");
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, startTest] = useTransition();
  const [deleting, startDelete] = useTransition();

  return (
    <div className="space-y-5">
      <section className="card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title">AI provider</h2>
          <span className={`badge ${providerLabel === "Local mode" ? "badge-warn" : "badge-success"}`}>{providerLabel}</span>
        </div>
        <p className="mt-1 text-sm text-muted">
          The key is stored in your private account and is never shown again after you save it.
        </p>

        <form action={formAction} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">
                Your name
              </label>
              <input id="name" name="name" className="input" defaultValue={name} maxLength={60} required />
            </div>
            <div>
              <label className="label" htmlFor="dailyGoal">
                Daily goal (minutes)
              </label>
              <input id="dailyGoal" name="dailyGoal" type="number" min={10} max={240} step={5} className="input" defaultValue={dailyGoal} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="provider">
                Provider
              </label>
              <select
                id="provider"
                name="provider"
                className="input"
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
              >
                {PROVIDERS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-muted">{PROVIDERS.find((option) => option.id === selected)?.hint}</p>
            </div>

            {selected !== "auto" ? (
              <>
                <div>
                  <label className="label" htmlFor="model">
                    Model
                  </label>
                  <input id="model" name="model" className="input" defaultValue={model} placeholder="Leave empty for the default" />
                </div>
                {selected !== "neon" ? (
                  <>
                    <div>
                      <label className="label" htmlFor="apiKey">
                        API key {hasKey ? "(a key is saved)" : ""}
                      </label>
                      <input
                        id="apiKey"
                        name="apiKey"
                        type="password"
                        className="input"
                        placeholder={hasKey ? "Leave empty to keep the saved key" : selected === "ollama" ? "Not needed for Ollama" : "Paste your key"}
                        autoComplete="off"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label" htmlFor="baseUrl">
                        Base URL (optional)
                      </label>
                      <input id="baseUrl" name="baseUrl" className="input" defaultValue={baseUrl} placeholder="Only change this for a proxy or local server" />
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted sm:col-span-2">
                    The app uses NEON_AI_GATEWAY_TOKEN and NEON_AI_GATEWAY_BASE_URL on the server. Buy AI Gateway
                    credits in Neon if a model call returns 403.
                  </p>
                )}
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {pending ? "Saving…" : "Save settings"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={testing}
              onClick={() => startTest(async () => setTest(await testAiAction()))}
            >
              {testing ? <Loader2 size={16} className="animate-spin" /> : <FlaskConical size={16} />}
              Test connection
            </button>
          </div>

          {state?.message ? (
            <p className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>
              {state.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
              {state.message}
            </p>
          ) : null}

          {test ? (
            <p className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${test.ok ? "bg-success-soft text-success" : "bg-warn-soft text-warn"}`}>
              {test.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
              {test.message}
            </p>
          ) : null}
        </form>
      </section>

      <section className="card p-5 md:p-6">
        <h2 className="section-title flex items-center gap-2">
          <KeyRound size={17} className="text-accent" /> Account
        </h2>
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-line px-3 py-2.5">
            <p className="text-xs text-muted">Email</p>
            <p className="font-medium">{email}</p>
          </div>
          <div className="rounded-xl border border-line px-3 py-2.5">
            <p className="text-xs text-muted">Sign-in</p>
            <p className="font-medium">Email and password</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Password change is not part of this build yet.</p>
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-xs text-muted">Deleting your account removes your projects, lessons, cards and uploaded files.</p>
          <button
            type="button"
            className="btn btn-secondary mt-2 text-danger"
            disabled={deleting}
            onClick={() => {
              if (!confirm("Delete your account and all your study data? This cannot be undone.")) return;
              startDelete(async () => {
                await deleteAccountAction();
              });
            }}
          >
            {deleting ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface-2 p-4 text-xs text-muted">
        <p className="flex items-center gap-1.5 font-semibold text-ink">
          <ShieldCheck size={14} className="text-success" /> What each mode does
        </p>
        <p className="mt-2">
          <span className="font-semibold text-ink">Local mode:</span> lessons quote your text and build gap-fill cards.
          The tutor returns sentences from your files. The explanation checker only looks for key terms.
        </p>
        <p className="mt-1.5">
          <span className="font-semibold text-ink">AI mode:</span> your provider writes lessons, examples (marked as extra)
          and grades explanations. The tutor still uses your files as the only facts.
        </p>
        <p className="mt-1.5">Keys are stored in your own Postgres database and never sent back to the page.</p>
      </section>
    </div>
  );
}
