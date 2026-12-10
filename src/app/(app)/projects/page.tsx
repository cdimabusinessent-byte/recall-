import Link from "next/link";
import { ArrowRight, FolderOpen, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Projects — Recall" };
export const dynamic = "force-dynamic";

const GOAL_LABEL: Record<string, string> = {
  exam: "Exam",
  understand: "Understand",
  seminar: "Seminar",
  speech: "Talk",
  general: "General",
};

export default async function ProjectsPage() {
  const user = await requireUser();

  const projects = await db.project.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { lessons: true, cards: true, materials: true } },
      lessons: { select: { completedAt: true } },
    },
  });

  const due = await db.card.groupBy({
    by: ["projectId"],
    where: { project: { userId: user.id }, due: { lte: new Date() } },
    _count: { _all: true },
  });
  const dueMap = new Map(due.map((row) => [row.projectId, row._count._all]));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Projects</h1>
          <p className="mt-1 text-sm text-muted">One project for each subject, course or talk.</p>
        </div>
        <Link href="/projects/new" className="btn btn-primary">
          <Plus size={16} /> New project
        </Link>
      </header>

      {projects.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
            <FolderOpen size={22} />
          </span>
          <h2 className="mt-4 text-lg font-bold">No projects yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            Upload a file or paste text. Recall will build your first lesson path from it.
          </p>
          <Link href="/projects/new" className="btn btn-primary mt-5">
            Add your first material <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => {
            const total = project._count.lessons;
            const done = project.lessons.filter((l) => l.completedAt).length;
            const percent = total ? Math.round((done / total) * 100) : 0;
            const dueCount = dueMap.get(project.id) ?? 0;
            return (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="card group flex flex-col p-5 transition-colors hover:border-accent/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-bold leading-snug">{project.title}</h2>
                  <span
                    className={`badge ${
                      project.status === "ready"
                        ? "badge-success"
                        : project.status === "processing"
                          ? "badge-warn"
                          : project.status === "error"
                            ? "badge-danger"
                            : ""
                    }`}
                  >
                    {project.status === "ready"
                      ? "Ready"
                      : project.status === "processing"
                        ? "Building"
                        : project.status === "error"
                          ? "Needs attention"
                          : project.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {[project.subject, GOAL_LABEL[project.goal] ?? project.goal, `${project._count.materials} source${project._count.materials === 1 ? "" : "s"}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      {done} / {total} lessons
                    </span>
                    <span>{percent}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${percent}%` }} />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="text-muted">
                    {project._count.cards} cards
                    {dueCount > 0 ? (
                      <span className="ml-1.5 font-semibold text-warn">{dueCount} due</span>
                    ) : null}
                  </span>
                  <span className="font-semibold text-accent opacity-0 transition-opacity group-hover:opacity-100">Open →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
