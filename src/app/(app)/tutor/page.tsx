import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { providerLabel, resolveAi } from "@/lib/ai/provider";
import { TUTOR_MODES } from "@/lib/ai/tutor";
import { TutorClient } from "@/components/tutor-client";

export const metadata = { title: "AI Tutor — Recall" };
export const dynamic = "force-dynamic";

export default async function TutorPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;

  const projects = await db.project.findMany({
    where: { userId: user.id, status: "ready" },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true },
  });

  const selected = projects.find((project) => project.id === sp.project) ?? projects[0] ?? null;

  const messages = selected
    ? await db.message.findMany({
        where: { projectId: selected.id },
        orderBy: { createdAt: "asc" },
        take: 40,
        select: { role: true, content: true, mode: true },
      })
    : [];

  const label = providerLabel(resolveAi(user));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">AI Tutor</h1>
          <p className="mt-1 text-sm text-muted">Ask about your own material. Answers cite your sources.</p>
        </div>
        <span className={`badge ${label === "Local mode" ? "badge-warn" : "badge-success"}`}>
          {label === "Local mode" ? "Local mode — source-only answers" : label}
        </span>
      </header>

      {projects.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
            <MessageCircleQuestion size={22} />
          </span>
          <h2 className="mt-4 text-lg font-bold">The tutor needs material</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Build a project first. The tutor only answers from your uploaded files, so it cannot make things up.
          </p>
          <Link href="/projects/new" className="btn btn-primary mt-5">
            Add material
          </Link>
        </div>
      ) : selected ? (
        <>
          {projects.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/tutor?project=${project.id}`}
                  className={`badge ${project.id === selected.id ? "badge-accent" : ""}`}
                >
                  {project.title}
                </Link>
              ))}
            </div>
          ) : null}

          <TutorClient
            projectId={selected.id}
            projectTitle={selected.title}
            providerLabel={label}
            modes={TUTOR_MODES.map((mode) => ({ id: mode.id, label: mode.label }))}
            initialMessages={messages.map((message) => ({ role: message.role, content: message.content, mode: message.mode }))}
          />
        </>
      ) : null}
    </div>
  );
}
