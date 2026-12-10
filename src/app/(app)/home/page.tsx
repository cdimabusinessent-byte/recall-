import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Flame,
  Plus,
  Repeat2,
  Sparkles,
  Swords,
  Target,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { levelFor } from "@/lib/progress";

export const metadata = { title: "Home — Recall" };
export const dynamic = "force-dynamic";

function dayLabel(date: Date) {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][date.getDay()];
}

export default async function HomePage() {
  const user = await requireUser();
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 6 * 86_400_000);
  weekAgo.setHours(0, 0, 0, 0);
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const [nextLesson, dueCount, doneCount, sessions, projectCount, activities] = await Promise.all([
    db.lesson.findFirst({
      where: { project: { userId: user.id }, completedAt: null },
      orderBy: [{ project: { updatedAt: "desc" } }, { idx: "asc" }],
      include: { project: { select: { id: true, title: true } }, module: { select: { title: true } } },
    }),
    db.card.count({ where: { project: { userId: user.id }, due: { lte: now } } }),
    db.lesson.count({ where: { project: { userId: user.id }, completedAt: { not: null } } }),
    db.studySession.findMany({
      where: { userId: user.id, startedAt: { gte: weekAgo } },
      select: { minutes: true, startedAt: true },
    }),
    db.project.count({ where: { userId: user.id } }),
    db.activity.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const activityProjectIds = [...new Set(activities.map((a) => a.projectId).filter((id): id is string => Boolean(id)))];
  const activityProjects = activityProjectIds.length
    ? await db.project.findMany({ where: { id: { in: activityProjectIds } }, select: { id: true, title: true } })
    : [];
  const projectTitles = new Map(activityProjects.map((project) => [project.id, project.title]));

  const level = levelFor(user.xp);
  const todayMinutes = sessions
    .filter((s) => s.startedAt >= todayStart)
    .reduce((total, s) => total + s.minutes, 0);

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getTime() - (6 - i) * 86_400_000);
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 86_400_000);
    const minutes = sessions
      .filter((s) => s.startedAt >= start && s.startedAt < end)
      .reduce((total, s) => total + s.minutes, 0);
    return { label: dayLabel(date), minutes, isToday: i === 6 };
  });
  const maxMinutes = Math.max(15, ...days.map((d) => d.minutes));

  const activityText: Record<string, string> = {
    project: "created a project",
    lesson: "finished a lesson",
    review: "reviewed a flashcard",
    attempt: "answered a question",
    explain: "explained an idea back",
    practice: "practised questions",
    battle: "played Brain Battle",
    "battle-win": "won Brain Battle",
    exam: "took an exam simulation",
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Hi, {user.name.split(" ")[0]}.</h1>
          <p className="mt-1 text-sm text-muted">
            {todayMinutes >= user.dailyGoal
              ? "You hit your daily goal. Anything more is a bonus."
              : nextLesson
                ? "One short lesson now keeps the streak alive."
                : "Create a project to start your first lesson."}
          </p>
        </div>
        <Link href="/projects/new" className="btn btn-primary">
          <Plus size={16} /> New project
        </Link>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Flame size={16} className="text-warn" /> Streak
          </div>
          <p className="mt-1 text-2xl font-bold">
            {user.streak} <span className="text-sm font-medium text-muted">{user.streak === 1 ? "day" : "days"}</span>
          </p>
          <p className="text-xs text-muted">Study today to keep it.</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Target size={16} className="text-accent" /> Daily goal
          </div>
          <p className="mt-1 text-2xl font-bold">
            {todayMinutes} <span className="text-sm font-medium text-muted">/ {user.dailyGoal} min</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${Math.min(100, Math.round((todayMinutes / user.dailyGoal) * 100))}%` }}
            />
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Repeat2 size={16} className="text-success" /> Due today
          </div>
          <p className="mt-1 text-2xl font-bold">
            {dueCount} <span className="text-sm font-medium text-muted">cards</span>
          </p>
          <p className="text-xs text-muted">{dueCount > 0 ? "About 4 minutes." : "All clear for now."}</p>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="card p-5 md:p-6">
          <div className="flex items-center justify-between">
            <h2 className="section-title flex items-center gap-2">
              <BookOpen size={17} className="text-accent" /> Continue learning
            </h2>
            {nextLesson ? <span className="badge">{nextLesson.minutes} min</span> : null}
          </div>

          {nextLesson ? (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{nextLesson.project.title}</p>
              <h3 className="mt-1 text-xl font-bold tracking-tight">{nextLesson.title}</h3>
              <p className="mt-1.5 line-clamp-2 text-sm text-muted">{nextLesson.summary}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/learn/${nextLesson.id}`} className="btn btn-primary">
                  Start lesson <ArrowRight size={16} />
                </Link>
                <Link href={`/projects/${nextLesson.project.id}`} className="btn btn-secondary">
                  View path
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-line p-6 text-center">
              <p className="text-sm text-muted">
                {projectCount === 0
                  ? "No lessons yet. Add your first file to build a path."
                  : "You finished every lesson. Review your cards, or build a new path."}
              </p>
              <Link href={projectCount === 0 ? "/projects/new" : "/revision"} className="btn btn-primary mt-3">
                {projectCount === 0 ? "Add material" : "Review now"} <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="section-title">Today's review</h2>
          {dueCount > 0 ? (
            <>
              <p className="mt-2 text-sm text-muted">
                {dueCount} card{dueCount === 1 ? "" : "s"} are due. Rate each one honestly and the next date is set for
                you.
              </p>
              <Link href="/revision" className="btn btn-primary mt-4 w-full">
                <Repeat2 size={16} /> Review {dueCount} card{dueCount === 1 ? "" : "s"}
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">Nothing is due right now. You can still practise or study ahead.</p>
              <Link href="/practice" className="btn btn-secondary mt-4 w-full">
                <Swords size={16} /> Open practice
              </Link>
            </>
          )}
          <div className="mt-4 border-t border-line pt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Level {level.level}</span>
              <span className="text-muted">
                {user.xp} / {level.next} XP
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(level.progress * 100)}%` }} />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="card p-5">
          <h2 className="section-title">This week</h2>
          <p className="mt-1 text-sm text-muted">
            {sessions.reduce((t, s) => t + s.minutes, 0)} minute
            {sessions.reduce((t, s) => t + s.minutes, 0) === 1 ? "" : "s"} studied in the last 7 days.
          </p>
          <div className="mt-5 flex h-32 items-end gap-2">
            {days.map((day) => (
              <div key={day.label + day.isToday} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-24 w-full items-end">
                  <div
                    className={`w-full rounded-t-md ${day.isToday ? "bg-accent" : "bg-accent/35"}`}
                    style={{ height: `${Math.max(4, Math.round((day.minutes / maxMinutes) * 100))}%` }}
                    title={`${day.minutes} minutes`}
                  />
                </div>
                <span className={`text-[11px] ${day.isToday ? "font-bold text-accent" : "text-muted"}`}>{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="section-title">Recent activity</h2>
          {activities.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Your study actions will show here.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {activities.map((activity) => (
                <li key={activity.id} className="flex items-start justify-between gap-2 text-sm">
                  <span className="text-muted">
                    You {activityText[activity.kind] ?? activity.kind}
                    {activity.projectId && projectTitles.get(activity.projectId) ? ` in ${projectTitles.get(activity.projectId)}` : ""}.
                  </span>
                  {activity.xp > 0 ? <span className="shrink-0 text-xs font-semibold text-success">+{activity.xp} XP</span> : null}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
            <span className="text-xs text-muted">{doneCount} lessons finished</span>
            <Link href="/progress" className="text-xs font-semibold text-accent hover:underline">
              See progress
            </Link>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm text-muted">
        <Sparkles size={15} className="mr-1.5 inline text-accent" />
        Study in short blocks. Review beats rereading.
      </section>
    </div>
  );
}
