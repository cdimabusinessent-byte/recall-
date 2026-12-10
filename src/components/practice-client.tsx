"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  GraduationCap,
  Loader2,
  Sparkles,
  Swords,
  Target,
  Timer,
  X,
  Zap,
} from "lucide-react";
import { finishSessionAction, recordAttemptAction } from "@/app/actions/study";

export type PracticeQuestion = {
  id: string;
  type: string;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  topic: string;
};

type Mode = "practice" | "battle" | "exam";

type Unlocked = { id: string; title: string; detail: string };

type Result = {
  percent: number;
  xp: number;
  passed?: boolean;
  won?: boolean;
  unlocked: Unlocked[];
};

const MODES: { id: Mode; title: string; icon: typeof Swords; body: string; detail: string }[] = [
  { id: "practice", title: "Practice", icon: Target, body: "Every question comes from your material. No timer. Read each explanation.", detail: "Calm and thorough" },
  { id: "battle", title: "Brain Battle", icon: Swords, body: "Ten seconds each. Fast answers score more.", detail: "Beat 80% to win" },
  { id: "exam", title: "Exam mode", icon: GraduationCap, body: "Timed test with a pass mark and a topic breakdown.", detail: "Pass mark 70%" },
];

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function same(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function PracticeClient({
  projectId,
  projectTitle,
  questions,
}: {
  projectId: string;
  projectTitle: string;
  questions: PracticeQuestion[];
}) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [queue, setQueue] = useState<PracticeQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [shortAnswer, setShortAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<{ correct: boolean; note: string } | null>(null);
  const [correct, setCorrect] = useState(0);
  const [points, setPoints] = useState(0);
  const [timeLeft, setTimeLeft] = useState(10);
  const [examLeft, setExamLeft] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [finishing, setFinishing] = useState(false);

  const answersRef = useRef<boolean[]>([]);
  const startedAt = useRef(0);
  const finishedRef = useRef(false);

  const question = queue[index];
  const isLast = index + 1 >= queue.length;

  function start(nextMode: Mode) {
    const count = Math.min(questions.length, nextMode === "exam" ? 15 : 10);
    setMode(nextMode);
    setQueue(shuffle(questions).slice(0, count));
    setIndex(0);
    setSelected(null);
    setShortAnswer("");
    setRevealed(false);
    setFeedback(null);
    setCorrect(0);
    setPoints(0);
    setResult(null);
    setTimeLeft(10);
    setExamLeft(nextMode === "exam" ? 15 * 60 : 0);
    answersRef.current = [];
    startedAt.current = Date.now();
    finishedRef.current = false;
  }

  function reset() {
    setMode(null);
    setQueue([]);
    setResult(null);
    answersRef.current = [];
  }

  async function finish(extra: boolean[] = []) {
    if (!mode || finishedRef.current) return;
    finishedRef.current = true;
    setFinishing(true);
    const answers = [...answersRef.current, ...extra];
    const total = queue.length || 1;
    const response = await finishSessionAction({
      mode,
      correct: answers.filter(Boolean).length,
      total,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
    });
    setFinishing(false);
    setResult({
      percent: "percent" in response ? (response.percent as number) : 0,
      xp: response.xp ?? 0,
      passed: "passed" in response ? (response.passed as boolean) : undefined,
      won: "won" in response ? (response.won as boolean) : undefined,
      unlocked: response.unlocked ?? [],
    });
  }

  function submitAnswer(value: string, isCorrect: boolean, note?: string) {
    if (feedback || !question) return;
    setSelected(value);
    setFeedback({ correct: isCorrect, note: note ?? question.explanation });
    answersRef.current = [...answersRef.current, isCorrect];
    if (isCorrect) {
      setCorrect((value) => value + 1);
      if (mode === "battle") setPoints((value) => value + 40 + Math.max(0, timeLeft) * 6);
    }
    void recordAttemptAction({
      questionId: question.id,
      correct: isCorrect,
      ms: Math.max(0, Date.now() - startedAt.current - index * 10_000),
      mode: mode ?? "practice",
    }).catch(() => undefined);
  }

  function pickOption(option: string) {
    if (!question) return;
    submitAnswer(option, same(option, question.answer));
  }

  function next() {
    if (isLast) {
      void finish();
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
    setShortAnswer("");
    setRevealed(false);
    setFeedback(null);
    setTimeLeft(10);
  }

  useEffect(() => {
    if (mode !== "battle" || !question || feedback || result) return;
    if (timeLeft <= 0) {
      submitAnswer("", false, "Time is up. Read the explanation, then continue.");
      return;
    }
    const timer = setTimeout(() => setTimeLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, timeLeft, feedback, result, question]);

  useEffect(() => {
    if (mode !== "exam" || result) return;
    if (examLeft <= 0) {
      if (!finishedRef.current) void finish();
      return;
    }
    const timer = setTimeout(() => setExamLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, examLeft, result]);

  if (result) {
    const won = result.won ?? result.passed ?? result.percent >= 70;
    return (
      <div className="card animate-pop mx-auto max-w-xl p-6 text-center md:p-9">
        <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${won ? "bg-success-soft text-success" : "bg-warn-soft text-warn"}`}>
          {won ? <Check size={30} /> : <Target size={28} />}
        </span>
        <h2 className="mt-4 text-2xl font-bold">{result.percent}%</h2>
        <p className="mt-1 text-sm text-muted">
          {mode === "exam"
            ? result.passed
              ? "You passed the exam simulation."
              : "Not a pass this time. Review the weak topics and try again."
            : mode === "battle"
              ? result.won
                ? "You won the Brain Battle."
                : "Battle over. Fast, correct answers win it."
              : "Practice set finished."}
        </p>
        <p className="mt-2 text-sm font-semibold text-success">+{result.xp} XP</p>

        {result.unlocked.length > 0 ? (
          <div className="mt-4 space-y-2 text-left">
            {result.unlocked.map((item) => (
              <div key={item.id} className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm">
                <Sparkles size={15} className="text-accent" /> New badge: <span className="font-semibold">{item.title}</span>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <button type="button" className="btn btn-primary" onClick={() => mode && start(mode)}>
            Play again
          </button>
          <button type="button" className="btn btn-secondary" onClick={reset}>
            Change mode
          </button>
          <Link href={`/projects/${projectId}`} className="btn btn-secondary">
            Project
          </Link>
        </div>
      </div>
    );
  }

  if (!mode) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          {questions.length} questions in <span className="font-semibold text-ink">{projectTitle}</span>.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => start(option.id)}
              className="card group p-5 text-left transition-colors hover:border-accent/60"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
                <option.icon size={19} />
              </span>
              <h2 className="mt-3 font-bold">{option.title}</h2>
              <p className="mt-1 text-sm text-muted">{option.body}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-accent">
                {option.detail} <ArrowRight size={12} />
              </span>
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-xs text-muted">
          <Zap size={13} className="mr-1 inline text-accent" /> Brain Battle gives more points for faster answers. Exam mode
          writes your score and time into Progress.
        </div>
      </div>
    );
  }

  if (!question) return null;

  const showResult = Boolean(feedback);
  const isTimeout = selected === "" && feedback && !feedback.correct;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="badge badge-accent capitalize">{mode === "battle" ? "Brain Battle" : mode === "exam" ? "Exam" : "Practice"}</span>
        <div className="flex items-center gap-3">
          {mode === "battle" ? (
            <span className={`inline-flex items-center gap-1 font-semibold ${timeLeft <= 3 ? "text-danger" : ""}`}>
              <Timer size={13} /> {timeLeft}s
            </span>
          ) : null}
          {mode === "exam" ? (
            <span className={`inline-flex items-center gap-1 font-semibold ${examLeft <= 60 ? "text-danger" : ""}`}>
              <Timer size={13} /> {Math.floor(examLeft / 60)}:{String(examLeft % 60).padStart(2, "0")}
            </span>
          ) : null}
          {mode === "battle" ? <span className="font-semibold text-accent">{points} pts</span> : null}
          <span>
            {index + 1} / {queue.length}
          </span>
        </div>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(index / queue.length) * 100}%` }} />
      </div>

      <div className="card animate-fade-up p-5 md:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{question.topic || "Question"}</p>
        <p className="mt-2 whitespace-pre-line text-lg font-semibold leading-snug">{question.prompt}</p>

        {question.options.length > 0 ? (
          <div className="mt-4 space-y-2">
            {question.options.map((option, optionIndex) => {
              const correctOption = same(option, question.answer);
              const chosen = selected === option;
              return (
                <button
                  key={optionIndex}
                  type="button"
                  disabled={showResult}
                  onClick={() => pickOption(option)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors ${
                    showResult && correctOption
                      ? "border-success bg-success-soft"
                      : showResult && chosen && !correctOption
                        ? "border-danger bg-danger-soft"
                        : "border-line bg-surface hover:border-accent"
                  }`}
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-line text-[11px] font-bold">
                    {showResult && correctOption ? <Check size={12} /> : showResult && chosen ? <X size={12} /> : String.fromCharCode(65 + optionIndex)}
                  </span>
                  {option}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-4">
            <textarea
              className="input min-h-28 resize-y"
              placeholder="Write your answer in a few words."
              value={shortAnswer}
              onChange={(event) => setShortAnswer(event.target.value)}
              disabled={showResult}
            />
            {!revealed ? (
              <button type="button" className="btn btn-secondary mt-2" onClick={() => setRevealed(true)}>
                Show the model answer
              </button>
            ) : (
              <div className="mt-3 rounded-xl bg-surface-2 px-3.5 py-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Model answer</p>
                <p className="mt-1.5 whitespace-pre-line">{question.answer}</p>
              </div>
            )}
            {!showResult ? (
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn btn-secondary flex-1" onClick={() => submitAnswer("self", false, "Compare your answer with the model answer, then review the lesson.")}>
                  I missed it
                </button>
                <button type="button" className="btn btn-primary flex-1" onClick={() => submitAnswer("self", true)}>
                  I got it right
                </button>
              </div>
            ) : null}
          </div>
        )}

        {feedback ? (
          <div className="mt-4 rounded-xl bg-surface-2 px-3.5 py-3 text-sm">
            <p className={`font-semibold ${feedback.correct ? "text-success" : "text-danger"}`}>
              {feedback.correct ? "Correct." : isTimeout ? "Time is up." : "Not quite."}
            </p>
            {feedback.note ? <p className="mt-1 text-muted">{feedback.note}</p> : null}
          </div>
        ) : null}
      </div>

      <div className="flex scroll-mb-28 items-center justify-between">
        <button type="button" className="btn btn-ghost" onClick={reset} disabled={finishing}>
          Quit
        </button>
        {showResult ? (
          <button type="button" className="btn btn-primary" onClick={next} disabled={finishing}>
            {finishing ? <Loader2 size={16} className="animate-spin" /> : null}
            {isLast ? (finishing ? "Saving…" : "See result") : "Next"} <ArrowRight size={16} />
          </button>
        ) : null}
      </div>
      <p className="text-center text-[11px] text-muted">
        {correct} correct · {answersRef.current.length} answered
      </p>
    </div>
  );
}
