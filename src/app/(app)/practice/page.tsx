import Link from "next/link";
import { Swords } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PracticeClient, type PracticeQuestion } from "@/components/practice-client";

export const metadata = { title: "Practice — Recall" };
export const dynamic = "force-dynamic";

function parseOptions(raw: string): string[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default async function PracticePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;

  const projects = await db.project.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, status: true, _count: { select: { questions: true } } },
  });
  const available = projects.filter((project) => project._count.questions > 0);
  const selected = available.find((project) => project.id === sp.project) ?? available[0] ?? null;

  const questions = selected
    ? await db.question.findMany({
        where: { projectId: selected.id },
        orderBy: { difficulty: "asc" },
        take: 80,
      })
    : [];

  const payload: PracticeQuestion[] = questions.map((question) => ({
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    options: parseOptions(question.options),
    answer: question.answer,
    explanation: question.explanation,
    topic: question.topic,
  }));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Practice</h1>
        <p className="mt-1 text-sm text-muted">Quick practice, Brain Battle, or a timed exam. Every question comes from your material.</p>
      </header>

      {available.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {available.map((project) => (
            <Link
              key={project.id}
              href={`/practice?project=${project.id}`}
              className={`badge ${project.id === selected?.id ? "badge-accent" : ""}`}
            >
              {project.title} · {project._count.questions}
            </Link>
          ))}
        </div>
      ) : null}

      {!selected || payload.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
            <Swords size={22} />
          </span>
          <h2 className="mt-4 text-lg font-bold">No questions yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Finish building a project. Recall creates practice questions from the lessons it writes.
          </p>
          <Link href="/projects" className="btn btn-primary mt-5">
            Go to projects
          </Link>
        </div>
      ) : (
        <PracticeClient projectId={selected.id} projectTitle={selected.title} questions={payload} />
      )}
    </div>
  );
}
