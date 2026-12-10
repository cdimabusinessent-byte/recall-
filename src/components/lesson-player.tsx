"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageCircleQuestion,
  Repeat2,
  Sparkles,
  X,
} from "lucide-react";
import { completeLessonAction, gradeExplanationAction } from "@/app/actions/study";

type Row = { label: string; value: string };

export type LessonStep =
  | { type: "concept"; title: string; body: string; source?: string; supplementary?: boolean }
  | { type: "example"; title: string; body: string; supplementary?: boolean }
  | { type: "visual"; title: string; rows: Row[] }
  | { type: "check"; question: string; options: string[]; answer: number; explanation: string }
  | { type: "recall"; prompt: string; answer: string }
  | { type: "explain"; prompt: string; keyPoints: string[] }
  | { type: "summary"; points: string[] };

type Evaluation = {
  score: number;
  covered: string[];
  missing: string[];
  feedback: string;
  nextStep: string;
  gradedBy: "ai" | "local";
};

type Unlocked = { id: string; title: string; detail: string };

const STEP_META: Record<string, { label: string; icon: typeof BookOpen; tone: string }> = {
  concept: { label: "Concept", icon: BookOpen, tone: "text-accent" },
  example: { label: "Everyday example", icon: Lightbulb, tone: "text-warn" },
  visual: { label: "Key terms", icon: ListChecks, tone: "text-accent" },
  check: { label: "Quick check", icon: CheckCircle2, tone: "text-success" },
  recall: { label: "Recall", icon: Repeat2, tone: "text-accent" },
  explain: { label: "Explain it back", icon: MessageCircleQuestion, tone: "text-success" },
  summary: { label: "Summary", icon: Sparkles, tone: "text-accent" },
};

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="prose-lesson text-[0.975rem] leading-relaxed">
      {text.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
}

export function LessonPlayer({
  lessonId,
  projectId,
  projectTitle,
  title,
  steps,
  summary,
  nextHref,
  alreadyDone,
}: {
  lessonId: string;
  projectId: string;
  projectTitle: string;
  title: string;
  steps: LessonStep[];
  summary: string;
  nextHref: string | null;
  alreadyDone: boolean;
}) {
  const safeSteps: LessonStep[] = steps.length > 0 ? steps : [{ type: "summary", points: summary ? [summary] : ["You reached the end of this lesson."] }];
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [explanation, setExplanation] = useState("");
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [grading, setGrading] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [finished, setFinished] = useState<{ xp: number; unlocked: Unlocked[]; already: boolean } | null>(null);
  const startedAt = useRef(Date.now());

  const step = safeSteps[index];
  const isLast = index === safeSteps.length - 1;
  const progress = Math.round(((index + 1) / safeSteps.length) * 100);
  const meta = STEP_META[step.type] ?? STEP_META.concept;
  const Icon = meta.icon;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [index]);

  const canContinue =
    step.type === "check" ? selected !== null : step.type === "explain" ? evaluation !== null : step.type === "recall" ? revealed : true;

  async function grade() {
    if (step.type !== "explain") return;
    setGrading(true);
    setExplainError(null);
    const result = await gradeExplanationAction({
      lessonId,
      concept: title,
      reference: summary,
      keyPoints: step.keyPoints,
      explanation,
    });
    setGrading(false);
    if (!result.ok || !("evaluation" in result) || !result.evaluation) {
      setExplainError(result.error ?? "Could not check your answer.");
      return;
    }
    setEvaluation(result.evaluation);
  }

  async function finish() {
    setFinishing(true);
    const result = await completeLessonAction({
      lessonId,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
    });
    setFinishing(false);
    if (result.ok) {
      setFinished({ xp: result.xp ?? 0, unlocked: ("unlocked" in result && result.unlocked) || [], already: Boolean("alreadyDone" in result && result.alreadyDone) });
    }
  }

  if (finished) {
    return (
      <div className="card animate-pop mx-auto max-w-2xl p-6 text-center md:p-10">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success-soft text-success">
          <Award size={30} />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Lesson complete</h1>
        <p className="mt-1 text-sm text-muted">
          {finished.already ? "You already finished this lesson. Review still helps." : "Good work. This idea is now in your path."}
        </p>
        {finished.xp > 0 ? <p className="mt-3 text-lg font-bold text-success">+{finished.xp} XP</p> : null}

        {finished.unlocked.length > 0 ? (
          <div className="mt-5 space-y-2 text-left">
            {finished.unlocked.map((achievement) => (
              <div key={achievement.id} className="flex items-center gap-3 rounded-xl bg-accent-soft px-3 py-2.5 text-sm">
                <Sparkles size={16} className="shrink-0 text-accent" />
                <span>
                  <span className="font-semibold">New badge: {achievement.title}.</span>{" "}
                  <span className="text-muted">{achievement.detail}</span>
                </span>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          {nextHref ? (
            <Link href={nextHref} className="btn btn-primary">
              Next lesson <ArrowRight size={16} />
            </Link>
          ) : (
            <Link href="/revision" className="btn btn-primary">
              Review cards <Repeat2 size={16} />
            </Link>
          )}
          <Link href={`/projects/${projectId}`} className="btn btn-secondary">
            Back to path
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted">Your cards are now due for spaced review.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/projects/${projectId}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> {projectTitle}
        </Link>
        <span className="text-xs text-muted">
          Step {index + 1} of {safeSteps.length}
        </span>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>

      <article key={index} className="card animate-fade-up p-5 md:p-7">
        <div className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide ${meta.tone}`}>
          <Icon size={15} /> {meta.label}
          {alreadyDone ? <span className="badge badge-success ml-auto normal-case">Completed before</span> : null}
        </div>

        {step.type === "concept" ? (
          <>
            <h2 className="mt-3 text-xl font-bold tracking-tight md:text-2xl">{step.title}</h2>
            <div className="mt-3">
              <Paragraphs text={step.body} />
            </div>
            {step.source ? <p className="mt-3 text-xs text-muted">Source: {step.source}</p> : null}
            {step.supplementary ? (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-warn-soft px-2.5 py-1 text-xs text-warn">
                <Lightbulb size={13} /> Extra explanation, not from your source.
              </p>
            ) : null}
          </>
        ) : null}

        {step.type === "example" ? (
          <>
            <h2 className="mt-3 text-xl font-bold tracking-tight md:text-2xl">{step.title}</h2>
            <div className="mt-3">
              <Paragraphs text={step.body} />
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-warn-soft px-2.5 py-1 text-xs text-warn">
              <Lightbulb size={13} /> Extra context, not a fact from your source.
            </p>
          </>
        ) : null}

        {step.type === "visual" ? (
          <>
            <h2 className="mt-3 text-xl font-bold tracking-tight md:text-2xl">{step.title}</h2>
            <dl className="mt-4 divide-y divide-line">
              {step.rows.map((row) => (
                <div key={row.label} className="grid gap-1 py-2.5 sm:grid-cols-[140px_1fr] sm:gap-3">
                  <dt className="text-sm font-semibold">{row.label}</dt>
                  <dd className="text-sm text-muted">{row.value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}

        {step.type === "check" ? (
          <>
            <h2 className="mt-3 whitespace-pre-line text-lg font-bold leading-snug">{step.question}</h2>
            <div className="mt-4 space-y-2">
              {step.options.map((option, optionIndex) => {
                const chosen = selected === optionIndex;
                const correct = optionIndex === step.answer;
                const show = selected !== null;
                return (
                  <button
                    key={optionIndex}
                    type="button"
                    disabled={show}
                    onClick={() => setSelected(optionIndex)}
                    className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors ${
                      show && correct
                        ? "border-success bg-success-soft"
                        : show && chosen && !correct
                          ? "border-danger bg-danger-soft"
                          : "border-line bg-surface hover:border-accent"
                    }`}
                  >
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-line text-[11px] font-bold">
                      {show && correct ? <Check size={12} /> : show && chosen ? <X size={12} /> : String.fromCharCode(65 + optionIndex)}
                    </span>
                    {option}
                  </button>
                );
              })}
            </div>
            {selected !== null ? (
              <div className="mt-4 rounded-xl bg-surface-2 px-3.5 py-3 text-sm">
                <p className={`font-semibold ${selected === step.answer ? "text-success" : "text-danger"}`}>
                  {selected === step.answer ? "Correct." : "Not quite."}
                </p>
                {step.explanation ? <p className="mt-1 text-muted">{step.explanation}</p> : null}
              </div>
            ) : null}
          </>
        ) : null}

        {step.type === "recall" ? (
          <>
            <h2 className="mt-3 text-lg font-bold leading-snug">{step.prompt}</h2>
            <p className="mt-2 text-sm text-muted">Say it out loud or write it down before you look.</p>
            {revealed ? (
              <div className="mt-4 rounded-xl bg-surface-2 px-3.5 py-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Model answer from your material</p>
                <p className="mt-1.5 whitespace-pre-line">{step.answer}</p>
              </div>
            ) : (
              <button type="button" className="btn btn-secondary mt-4" onClick={() => setRevealed(true)}>
                Show the answer
              </button>
            )}
          </>
        ) : null}

        {step.type === "explain" ? (
          <>
            <h2 className="mt-3 text-lg font-bold leading-snug">{step.prompt}</h2>
            <textarea
              className="input mt-3 min-h-32 resize-y"
              placeholder="Explain it in your own words. Short sentences are fine."
              value={explanation}
              onChange={(event) => {
                setExplanation(event.target.value);
                if (evaluation) setEvaluation(null);
              }}
              disabled={grading}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-primary" onClick={grade} disabled={grading || explanation.trim().length < 15}>
                {grading ? <Loader2 size={16} className="animate-spin" /> : <MessageCircleQuestion size={16} />}
                {grading ? "Checking…" : evaluation ? "Check again" : "Check my explanation"}
              </button>
              <span className="text-xs text-muted">{explanation.trim().split(/\s+/).filter(Boolean).length} words</span>
            </div>
            {explainError ? <p className="mt-2 text-sm text-danger">{explainError}</p> : null}

            {evaluation ? (
              <div className="mt-4 rounded-xl border border-line p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Explanation score</p>
                  <span className={`text-sm font-bold ${evaluation.score >= 80 ? "text-success" : evaluation.score >= 50 ? "text-warn" : "text-danger"}`}>
                    {evaluation.score} / 100
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={`h-full rounded-full ${evaluation.score >= 80 ? "bg-success" : evaluation.score >= 50 ? "bg-warn" : "bg-danger"}`}
                    style={{ width: `${evaluation.score}%` }}
                  />
                </div>
                <p className="mt-3 text-sm text-muted">{evaluation.feedback}</p>
                <p className="mt-1.5 text-sm">
                  <span className="font-semibold">Next step: </span>
                  {evaluation.nextStep}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {evaluation.covered.map((item) => (
                    <span key={item} className="badge badge-success">
                      <Check size={11} /> {item}
                    </span>
                  ))}
                  {evaluation.missing.map((item) => (
                    <span key={item} className="badge badge-warn">
                      <X size={11} /> {item}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[11px] text-muted">
                  {evaluation.gradedBy === "ai"
                    ? "Graded by your AI provider against your material."
                    : "Graded by the local checker: it looks for your key terms. It cannot judge ideas."}
                </p>
              </div>
            ) : null}
          </>
        ) : null}

        {step.type === "summary" ? (
          <>
            <h2 className="mt-3 text-xl font-bold tracking-tight">What to remember</h2>
            <ul className="mt-3 space-y-2.5">
              {step.points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </article>

      <div className="flex scroll-mb-28 items-center justify-between gap-2">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
          disabled={index === 0}
        >
          <ArrowLeft size={16} /> Back
        </button>

        {isLast ? (
          <button type="button" className="btn btn-primary" onClick={finish} disabled={finishing || !canContinue}>
            {finishing ? <Loader2 size={16} className="animate-spin" /> : <Award size={16} />}
            {finishing ? "Saving…" : "Finish lesson"}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setIndex((value) => value + 1)} disabled={!canContinue}>
            Continue <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
