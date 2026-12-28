"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { buildCurriculumForProject, createProjectWithMaterials } from "@/lib/pipeline";
import { awardXp } from "@/lib/progress";
import { checkRateLimit } from "@/lib/rate-limit";

export type CreateState = { error?: string | null };

const GOALS = ["exam", "understand", "seminar", "speech", "general"];
const INTENSITIES = ["relaxed", "balanced", "intense"];

export async function createProjectAction(_prev: CreateState, formData: FormData): Promise<CreateState> {
  const user = await requireUser();
  const rl = await checkRateLimit(`upload:${user.id}`, 20, 60 * 60 * 1000);
  if (!rl.ok) return { error: "Too many uploads. Try again later." };

  const title = String(formData.get("title") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const goal = String(formData.get("goal") ?? "general");
  const goalDetail = String(formData.get("goalDetail") ?? "").trim();
  const intensity = String(formData.get("intensity") ?? "balanced");
  const url = String(formData.get("url") ?? "").trim();
  const pastedText = String(formData.get("pastedText") ?? "").trim();
  const examRaw = String(formData.get("examDate") ?? "").trim();
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);

  if (title.length < 2) return { error: "Add a title for this project." };
  if (!url && !pastedText && files.length === 0) {
    return { error: "Add a source: upload a file, paste some text, or add a link." };
  }

  const examDate = examRaw ? new Date(examRaw) : null;

  const result = await createProjectWithMaterials(user.id, {
    title: title.slice(0, 120),
    subject: subject.slice(0, 80),
    goal: GOALS.includes(goal) ? goal : "general",
    goalDetail: goalDetail.slice(0, 200) || undefined,
    examDate: examDate && !Number.isNaN(examDate.getTime()) ? examDate : null,
    intensity: INTENSITIES.includes(intensity) ? intensity : "balanced",
    pastedText: pastedText || undefined,
    url: url || undefined,
    files,
  });

  await awardXp(user.id, 20, "project", { projectId: result.projectId });

  if (result.text) {
    after(async () => {
      await buildCurriculumForProject(result.projectId);
    });
  }

  revalidatePath("/projects");
  redirect(`/projects/${result.projectId}`);
}

export async function deleteProjectAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("projectId") ?? "");
  const project = await db.project.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!project) return;
  await db.project.delete({ where: { id: project.id } });
  revalidatePath("/projects");
  redirect("/projects");
}

export async function rebuildProjectAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("projectId") ?? "");
  const project = await db.project.findFirst({
    where: { id, userId: user.id },
    select: { id: true, status: true, updatedAt: true },
  });
  if (!project) return;
  // A build can stop early when a host ends the request. Allow a retry after five minutes.
  const stale = Date.now() - project.updatedAt.getTime() > 5 * 60 * 1000;
  if (project.status === "processing" && !stale) return;
  await db.project.update({ where: { id: project.id }, data: { status: "processing" } });
  after(async () => {
    await buildCurriculumForProject(project.id);
  });
  revalidatePath(`/projects/${project.id}`);
  redirect(`/projects/${project.id}`);
}

export async function toggleBookmarkAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("lessonId") ?? "");
  const lesson = await db.lesson.findUnique({
    where: { id },
    include: { project: { select: { userId: true } } },
  });
  if (!lesson || lesson.project.userId !== user.id) return;
  await db.lesson.update({ where: { id }, data: { bookmarked: !lesson.bookmarked } });
  revalidatePath(`/learn/${id}`);
  revalidatePath(`/projects/${lesson.projectId}`);
}
