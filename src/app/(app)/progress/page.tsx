import Link from "next/link";
import { Award, Check, Flame, Lock, Sparkles, Target, TrendingUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ACHIEVEMENTS, levelFor } from "@/lib/progress";

export const metadata = { title: "Progress — Recall" };
export const dynamic = "force-dynamic";

function parseIds(raw: string): string[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default async function ProgressPage() {
  const user = await requireUser();
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 13 * 86_400_000);
  weekAgo.setHours(0, 0, 0, 0);

  const [lessonsDone, sessions, activities, attempts, correctAttempts, reviewCount, projects, wrongAttempts] = await Promise.all([
    db.lesson.count({ where: { project: { userId: user.id }, completedAt: { not: null } } }),
    db.studySession.findMany({ where: { userId: user.id }, select: { minutes: true, startedAt: true } }),
    db.activity.findMany({ where: { userId: user.id, createdAt: { gte: weekAgo } }, select: { xp: true, createdAt: true } }),
    db.attempt.count({ where: { userId: user.id } }),
    db.attempt.count({ where: { userId: user.id, correct: true } }),
    db.activity.count({ where: { userId: user.id, kind: "review" } }),
    db.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, _count: { select: { lessons: true } }, lessons: { select: { completedAt: true } } },
    }),
    db.attempt.findMany({
      where: { userId: user.id, correct: false, questionId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 120,
      select: { questionId: true },
    }),
  ]);

  const level = levelFor(user.xp);
  const unlocked = new Set(parseIds(user.achievements));
  const totalMinutes = sessions.reduce((total, session) => total + session.minutes, 0);
  const accuracy = attempts > 0 ? Math.round((correctAttempts / attempts) * 100) : 0;

  const questionIds = [...new Set(wrongAttempts.map((attempt) => attempt.questionId).filter((id): id is string => Boolean(id)))].slice(0, 60);
  const questions = questionIds.length
    ? await db.question.findMany({ where: { id: { in: questionIds } }, select: { topic: true } })
    : [];
  const topicCounts = new Map<string, number>();
  for (const question of questions) {
    if (!question.topic) continue;
    topicCounts.set(question.topic, (topicCounts.get(question.topic) ?? 0) + 1);
  }
  const weakTopics = [...topicCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(now.getTime() - (13 - i) * 86_400_000);
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 86_400_000);
    let minutes = 0;
    for (const session of sessions) if (session.startedAt >= start && session.startedAt < end) minutes += session.minutes;
    return { date, minutes };
  });
  const maxMinutes = Math.max(10, ...days.map((day) => day.minutes));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Progress</h1>
        <p className="mt-1 text-sm text-muted">Real numbers from your study. No estimates.</p>
      </header>

      <section className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="section-title flex items-center gap-2">
              <TrendingUp size={17} className="text-accent" /> Level {level.level}
            </h2>
            <span className="badge badge-accent">{user.xp} XP</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(level.progress * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {level.next - user.xp} XP to level {level.level + 1}.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-surface-2 px-2 py-3">
              <p className="text-lg font-bold">{user.streak}</p>
              <p className="text-[11px] text-muted">day streak</p>
            </div>
            <div className="rounded-xl bg-surface-2 px-2 py-3">
              <p className="text-lg font-bold">{lessonsDone}</p>
              <p className="text-[11px] text-muted">lessons done</p>
            </div>
            <div className="rounded-xl bg-surface-2 px-2 py-3">
              <p className="text-lg font-bold">{totalMinutes >= 60 ? `${Math.round(totalMinutes / 60)}h` : totalMinutes}</p>
              <p className="text-[11px] text-muted">{totalMinutes >= 60 ? "studied" : "minutes"}</p>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="section-title">Study accuracy</h2>
          <p className="mt-2 text-3xl font-bold">
            {accuracy}% <span className="text-sm font-medium text-muted">of {attempts} questions</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            {correctAttempts} correct · {reviewCount} card reviews
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className={`h-full rounded-full ${accuracy >= 70 ? "bg-success" : accuracy >= 45 ? "bg-warn" : "bg-danger"}`} style={{ width: `${accuracy}%` }} />
          </div>
          <Link href="/practice" className="btn btn-secondary mt-4 w-full">
            <Target size={15} /> Practise weak topics
          </Link>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="section-title">XP in the last 14 days</h2>
        <p className="mt-1 text-xs text-muted">Minutes studied, per day.</p>
        {totalMinutes === 0 ? (
          <p className="mt-4 rounded-xl bg-surface-2 px-3 py-6 text-center text-sm text-muted">
            No study time yet. Start a lesson to fill this chart.
          </p>
        ) : (
        <div className="mt-4 flex h-36 items-end gap-1.5">
          {days.map((day) => (
            <div key={day.date.toISOString()} className="group flex flex-1 flex-col items-center gap-1">
              <div className="flex h-28 w-full items-end" title={`${day.minutes} minutes`}>
                <div
                  className={`w-full rounded-t ${day.minutes > 0 ? "bg-accent" : "bg-surface-2"}`}
                  style={{ height: `${Math.max(4, Math.round((day.minutes / maxMinutes) * 100))}%` }}
                />
              </div>
              <span className="text-[9px] text-muted">{day.date.getDate()}</span>
            </div>
          ))}
        </div>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="section-title flex items-center gap-2">
            <Award size={17} className="text-accent" /> Badges
          </h2>
          <p className="mt-1 text-xs text-muted">{unlocked.size} of {ACHIEVEMENTS.length} unlocked.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {ACHIEVEMENTS.map((achievement) => {
              const has = unlocked.has(achievement.id);
              return (
                <li
                  key={achievement.id}
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                    has ? "border-line bg-accent-soft" : "border-line bg-surface opacity-70"
                  }`}
                >
                  <span className={`mt-0.5 shrink-0 ${has ? "text-accent" : "text-muted"}`}>
                    {has ? <Sparkles size={15} /> : <Lock size={14} />}
                  </span>
                  <span>
                    <span className="block font-semibold">{achievement.title}</span>
                    <span className="block text-xs text-muted">{achievement.detail}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="section-title flex items-center gap-2">
              <Flame size={17} className="text-warn" /> Topics to revisit
            </h2>
            {weakTopics.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No wrong answers recorded yet. This list fills itself from your practice.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {weakTopics.map(([topic, count]) => (
                  <li key={topic} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate text-muted">{topic}</span>
                    <span className="badge badge-warn shrink-0">{count} miss{count === 1 ? "" : "es"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <h2 className="section-title">Projects</h2>
            <ul className="mt-3 space-y-2.5">
              {projects.length === 0 ? (
                <li className="text-sm text-muted">No projects yet.</li>
              ) : (
                projects.map((project) => {
                  const done = project.lessons.filter((lesson) => lesson.completedAt).length;
                  const total = project._count.lessons;
                  const percent = total ? Math.round((done / total) * 100) : 0;
                  return (
                    <li key={project.id}>
                      <Link href={`/projects/${project.id}`} className="block text-sm hover:text-accent">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">{project.title}</span>
                          <span className="text-xs text-muted">{percent}%</span>
                        </span>
                        <span className="mt-1 flex items-center gap-2">
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                            <span className="block h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
                          </span>
                          <span className="flex items-center gap-1 text-[11px] text-muted">
                            {done === total && total > 0 ? <Check size={11} className="text-success" /> : null}
                            {done}/{total}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-xs text-muted">
        XP comes from lessons (+30), card reviews (+2), correct questions (+5), explanations up to (+15), and Battle or Exam
        sessions. The streak counts a day when you study at least once.
      </section>
    </div>
  );
}
