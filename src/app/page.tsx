import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BrainCircuit,
  Check,
  FileUp,
  Footprints,
  GraduationCap,
  MessageCircleQuestion,
  Repeat2,
  Sparkles,
  Swords,
} from "lucide-react";
import { getUser } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";

const FEATURES = [
  {
    icon: Footprints,
    title: "Teach Me Like I'm 10",
    body: "Every lesson starts simple. Everyday words, short steps, then the details. You can still go deeper when you are ready.",
  },
  {
    icon: Swords,
    title: "Brain Battle",
    body: "A fast quiz against the clock. Streaks and points keep you sharp, and weak topics come back more often.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Explain It Back",
    body: "Say the idea in your own words. Recall compares it with your material and shows what you missed.",
  },
  {
    icon: GraduationCap,
    title: "Exam Mode",
    body: "A timed test with a pass mark. See your score by topic, then go straight to the lessons you need.",
  },
  {
    icon: Repeat2,
    title: "Never Forget",
    body: "Spaced repetition brings each card back just before you would forget it. Short daily reviews, long memory.",
  },
  {
    icon: BrainCircuit,
    title: "A tutor that reads your notes",
    body: "Ask questions about your own files. Answers come from your material, with sources shown, not made up.",
  },
];

const STEPS = [
  { n: "01", title: "Add your material", body: "PDF, Word, text, slides as PDF, a link, or paste text. Many files can go in one project." },
  { n: "02", title: "Learn in short lessons", body: "Recall builds a path: one idea per screen, checks as you go, and an everyday example for each hard idea." },
  { n: "03", title: "Remember it", body: "Flashcards, practice, Brain Battle and exam simulations keep the material alive in memory." },
];

export default async function LandingPage() {
  const user = await getUser();
  if (user) redirect("/home");

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,var(--accent-soft),transparent_70%)]"
      />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-accent-text">
            <Sparkles size={16} />
          </span>
          Recall
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-muted md:flex">
          <a href="#features" className="hover:text-ink">
            Features
          </a>
          <a href="#how" className="hover:text-ink">
            How it works
          </a>
          <a href="#honest" className="hover:text-ink">
            How it works without AI keys
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Link href="/login" className="btn btn-ghost">
            Log in
          </Link>
          <Link href="/register" className="btn btn-primary">
            Get started
          </Link>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-5">
        <section className="mx-auto max-w-3xl py-16 text-center md:py-24">
          <span className="badge badge-accent mb-5">
            <Sparkles size={13} /> Your material, turned into lessons
          </span>
          <h1 className="text-4xl font-bold leading-[1.08] tracking-tight md:text-6xl">
            Study less. <span className="text-accent">Remember more.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            Recall reads your files and builds a simple lesson path, flashcards and practice from them. Then it keeps
            the ideas alive with spaced review, so they stay in your head.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="btn btn-primary px-6 py-3 text-base">
              Start studying <ArrowRight size={17} />
            </Link>
            <Link href="/login" className="btn btn-secondary px-6 py-3 text-base">
              I have an account
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted">
            Works without an AI key. Bring OpenAI, Anthropic, Gemini or a local Ollama model when you want more.
          </p>
        </section>

        <section className="card mx-auto mb-20 max-w-4xl overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-5 py-3 text-xs text-muted">
            <span className="h-2.5 w-2.5 rounded-full bg-danger/60" />
            <span className="h-2.5 w-2.5 rounded-full bg-warn/60" />
            <span className="h-2.5 w-2.5 rounded-full bg-success/60" />
            <span className="ml-2">recall / lesson</span>
          </div>
          <div className="grid gap-6 p-6 md:grid-cols-[1fr_260px] md:p-8">
            <div>
              <span className="badge mb-3">Lesson 3 of 8 · 4 min</span>
              <h2 className="text-2xl font-bold tracking-tight">Big idea: Cell respiration</h2>
              <p className="prose-lesson mt-3 text-[0.975rem] text-muted">
                Cells need energy to do their work. Respiration is the set of steps that turns food into usable
                energy. The material compares it to a slow burn: the energy comes out in small amounts, step by step.
              </p>
              <div className="mt-5 space-y-2">
                {["It happens in every living cell.", "Food is broken down in steps.", "The energy is stored for later use."].map(
                  (line) => (
                    <div key={line} className="flex items-start gap-2 text-sm">
                      <Check size={16} className="mt-0.5 shrink-0 text-success" />
                      {line}
                    </div>
                  ),
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-surface-2 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Quick check</p>
              <p className="mt-2 text-sm font-medium">Which sentence comes from your material?</p>
              <div className="mt-3 space-y-2 text-sm">
                <p className="rounded-lg border border-line bg-surface px-3 py-2">The energy comes out in small steps.</p>
                <p className="rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 text-accent">
                  The energy comes out in small steps. ✓
                </p>
              </div>
              <p className="mt-3 text-xs text-muted">Every check is grounded in the file you uploaded.</p>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 pb-20">
          <div className="mb-8 max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight">Five study tools that work together</h2>
            <p className="mt-2 text-muted">
              Learn it simply, practise it fast, explain it back, test it, and review it at the right time.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <article key={feature.title} className="card p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
                  <feature.icon size={19} />
                </span>
                <h3 className="mt-4 font-bold">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{feature.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="scroll-mt-20 pb-20">
          <h2 className="mb-8 text-3xl font-bold tracking-tight">From file to memory in three steps</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => (
              <article key={step.n} className="card p-6">
                <span className="text-sm font-bold text-accent">{step.n}</span>
                <h3 className="mt-2 text-lg font-bold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">
            <FileUp size={16} className="shrink-0 text-accent" />
            PDF, DOCX, TXT, MD, RTF, CSV, XLSX, web links, and pasted text are read on your computer.
          </div>
        </section>

        <section id="honest" className="scroll-mt-20 pb-24">
          <div className="card grid gap-6 p-7 md:grid-cols-2 md:p-9">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Honest answers, even without a key</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Recall works in two modes. With an AI key, it writes lessons and grades explanations. Without one, it
                builds lessons directly from your text: it quotes your material, makes gap-fill cards, and says
                plainly that it is in local mode. It never makes up facts to fill a gap.
              </p>
              <Link href="/register" className="btn btn-primary mt-5">
                Try it now <ArrowRight size={16} />
              </Link>
            </div>
            <ul className="space-y-3 text-sm">
              {[
                "Answers show which file or page they came from.",
                "Extra examples are marked as extra, not as source.",
                "If your material does not cover something, Recall says so.",
                "Your files and notes stay in your private account.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-success" />
                  <span className="text-muted">{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-5 text-sm text-muted sm:flex-row">
          <p>Recall — a study workspace that keeps you honest.</p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-ink">
              Log in
            </Link>
            <Link href="/register" className="hover:text-ink">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
