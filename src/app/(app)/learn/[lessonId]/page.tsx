import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { LessonPlayer, type LessonStep } from "@/components/lesson-player";

export const dynamic = "force-dynamic";

function parseSteps(raw: string): LessonStep[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? (value as LessonStep[]) : [];
  } catch {
    return [];
  }
}

export default async function LearnPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const user = await requireUser();

  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, project: { userId: user.id } },
    include: { project: { select: { id: true, title: true } }, module: { select: { title: true } } },
  });

  if (!lesson) notFound();

  const next = await db.lesson.findFirst({
    where: { projectId: lesson.projectId, idx: { gt: lesson.idx } },
    orderBy: { idx: "asc" },
    select: { id: true },
  });

  return (
    <LessonPlayer
      lessonId={lesson.id}
      projectId={lesson.projectId}
      projectTitle={lesson.project.title}
      title={lesson.title}
      steps={parseSteps(lesson.steps)}
      summary={lesson.summary}
      nextHref={next ? `/learn/${next.id}` : null}
      alreadyDone={Boolean(lesson.completedAt)}
    />
  );
}
