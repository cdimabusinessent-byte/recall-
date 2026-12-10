import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  FileText,
  ListChecks,
  Loader2,
  RefreshCw,
  Repeat2,
  Swords,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { originalUrl } from "@/lib/storage";
import { rebuildProjectAction } from "@/app/actions/project";
import { AutoRefresh, DeleteProjectButton } from "@/components/project-actions";

export const metadata = { title: "Project — Recall" };
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const GOAL_LABEL: Record<string, string> = {
  exam: "Exam prep",
  understand: "Deep understanding",
  seminar: "Seminar",
  speech: "Talk",
  general: "General study",
};

const KIND_LABEL: Record<string, string> = {
  pdf: "PDF",
  docx: "Word",
  text: "Text",
  markdown: "Markdown",
  rtf: "RTF",
  csv: "CSV",
  sheet: "Spreadsheet",
  slides: "Slides",
  media: "Audio or video",
  image: "Image",
  url: "Web page",
  video: "Video",
  doc: "Old Word file",
  unknown: "Unknown",
  error: "Unreadable",
};

function sizeLabel(bytes: number) {
  if (bytes === 0) return "link";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseList(raw: string): string[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();

  const project = await db.project.findFirst({
    where: { id, userId: user.id },
    include: {
      materials: { orderBy: { createdAt: "asc" } },
      modules: { orderBy: { idx: "asc" }, include: { lessons: { orderBy: { idx: "asc" } } } },
      _count: { select: { cards: true, questions: true } },
    },
  });

  if (!project) notFound();

  const now = new Date();
  const [dueCount, totalLessons] = await Promise.all([
    db.card.count({ where: { projectId: project.id, due: { lte: now } } }),
    db.lesson.count({ where: { projectId: project.id } }),
  ]);

  const lessons = project.modules.flatMap((module) => module.lessons);
  const done = lessons.filter((lesson) => lesson.completedAt).length;
  const percent = totalLessons ? Math.round((done / totalLessons) * 100) : 0;
  const nextLesson = lessons.find((lesson) => !lesson.completedAt) ?? lessons[0] ?? null;
  const keyPoints = parseList(project.keyPoints);
  const originals = new Map<string, string>();
  for (const material of project.materials) {
    if (!material.storageKey) continue;
    const link = await originalUrl(material.storageKey);
    if (link) originals.set(material.id, link);
  }
  const processing = project.status === "processing";
  const stalled = processing && Date.now() - project.updatedAt.getTime() > 5 * 60 * 1000;

  return (
    <div className="space-y-6">
      <AutoRefresh active={processing && !stalled} />

      <header>
        <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> Projects
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{project.title}</h1>
              <span
                className={`badge ${
                  project.status === "ready"
                    ? "badge-success"
                    : project.status === "processing"
                      ? "badge-warn"
                      : "badge-danger"
                }`}
              >
                {project.status === "ready" ? "Ready" : project.status === "processing" ? "Building" : "Needs attention"}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              {[project.subject, GOAL_LABEL[project.goal] ?? project.goal, project.examDate ? `Exam ${project.examDate.toLocaleDateString()}` : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {nextLesson ? (
              <Link href={`/learn/${nextLesson.id}`} className="btn btn-primary">
                {done > 0 ? "Continue" : "Start"} <ArrowRight size={16} />
              </Link>
            ) : null}
            <form action={rebuildProjectAction}>
              <input type="hidden" name="projectId" value={project.id} />
              <button type="submit" className="btn btn-secondary" disabled={processing && !stalled}>
                {processing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                Rebuild
              </button>
            </form>
            <DeleteProjectButton projectId={project.id} />
          </div>
        </div>
      </header>

      {processing && !stalled ? (
        <div className="flex items-start gap-2 rounded-2xl border border-line bg-warn-soft px-4 py-3 text-sm text-warn">
          <Loader2 size={16} className="mt-0.5 shrink-0 animate-spin" />
          Building lessons from your material. This page updates by itself.
        </div>
      ) : null}

      {stalled ? (
        <div className="flex items-start gap-2 rounded-2xl border border-line bg-warn-soft px-4 py-3 text-sm text-warn">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>The build stopped before it finished. Press Rebuild to try again.</span>
        </div>
      ) : null}

      {project.status === "error" ? (
        <div className="flex items-start gap-2 rounded-2xl border border-line bg-danger-soft px-4 py-3 text-sm text-danger">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>{project.summary || "The lessons could not be built."} Add another source, then press Rebuild.</span>
        </div>
      ) : null}

      {project.summary && project.status !== "error" ? <p className="max-w-3xl text-sm leading-relaxed text-muted">{project.summary}</p> : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-title flex items-center gap-2">
                <BookOpen size={17} className="text-accent" /> Lesson path
              </h2>
              <span className="text-xs text-muted">
                {done} / {totalLessons} lessons · {percent}%
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
            </div>

            {lessons.length === 0 ? (
              <p className="mt-5 text-sm text-muted">
                {processing ? "Lessons will appear here in a moment." : "No lessons yet. Add material and press Rebuild."}
              </p>
            ) : (
              <div className="mt-5 space-y-5">
                {project.modules.map((module) => (
                  <div key={module.id}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{module.title}</p>
                    <ul className="mt-2 space-y-1.5">
                      {module.lessons.map((lesson) => (
                        <li key={lesson.id}>
                          <Link
                            href={`/learn/${lesson.id}`}
                            className="group flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition-colors hover:border-line hover:bg-surface-2"
                          >
                            <span
                              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                                lesson.completedAt ? "bg-success-soft text-success" : "bg-surface-2 text-muted"
                              }`}
                            >
                              {lesson.completedAt ? <Check size={14} /> : lesson.idx + 1}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{lesson.title}</span>
                              <span className="block text-xs text-muted">
                                {lesson.minutes} min · difficulty {lesson.difficulty}/3
                              </span>
                            </span>
                            <ArrowRight size={15} className="shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="section-title flex items-center gap-2">
              <FileText size={17} className="text-accent" /> Sources ({project.materials.length})
            </h2>
            <ul className="mt-3 space-y-2">
              {project.materials.map((material) => (
                <li key={material.id} className="rounded-xl border border-line px-3 py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText size={15} className="shrink-0 text-muted" />
                      <span className="truncate font-medium">{material.name}</span>
                      <span className="badge shrink-0">{KIND_LABEL[material.kind] ?? material.kind}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{sizeLabel(material.size)}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className={material.status === "failed" ? "text-danger" : ""}>
                      {material.status === "failed"
                        ? "Could not read"
                        : material.status === "partial"
                          ? `Read with warnings${material.chars ? ` · ${material.chars.toLocaleString()} characters` : ""}`
                          : `Read${material.chars ? ` · ${material.chars.toLocaleString()} characters` : ""}`}
                    </span>
                    {originals.get(material.id) ? (
                      <a
                        href={originals.get(material.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto inline-flex items-center gap-1 text-accent hover:underline"
                      >
                        <Download size={12} /> Original file
                      </a>
                    ) : null}
                  </div>
                  {material.error ? (
                    <p className={`mt-1 text-xs ${material.status === "failed" ? "text-danger" : "text-warn"}`}>{material.error}</p>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">
              Every lesson fact comes from these sources. Extra examples are marked when AI adds them.
            </p>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="section-title">Practice</h2>
            <p className="mt-1 text-xs text-muted">
              {project._count.questions} questions · {project._count.cards} cards
            </p>
            <div className="mt-3 space-y-2">
              <Link href={`/practice?project=${project.id}`} className="btn btn-secondary w-full justify-start">
                <Swords size={16} /> Practice or battle
              </Link>
              <Link href="/revision" className="btn btn-secondary w-full justify-start">
                <Repeat2 size={16} /> Review cards
                {dueCount > 0 ? <span className="badge badge-warn ml-auto">{dueCount} due</span> : null}
              </Link>
              <Link href={`/tutor?project=${project.id}`} className="btn btn-secondary w-full justify-start">
                <ListChecks size={16} /> Ask the tutor
              </Link>
            </div>
          </div>

          {keyPoints.length > 0 ? (
            <div className="card p-5">
              <h2 className="section-title">Key points</h2>
              <ul className="mt-3 space-y-2">
                {keyPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success" />
                    <span className="text-muted">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-xs text-muted">
            Lessons built by{" "}
            <span className="font-semibold text-ink">{project.generatedBy === "ai" ? "your AI provider" : "local mode"}</span>.
            {project.generatedBy === "ai"
              ? " Facts come from your sources; ask the tutor to check anything important."
              : " Local mode quotes and reorganises your text; it does not add new facts. Add an AI key in Settings for fuller explanations and feedback."}
          </div>
        </aside>
      </div>
    </div>
  );
}
