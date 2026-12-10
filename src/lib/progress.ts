import "server-only";
import { db } from "./db";

export type Achievement = { id: string; title: string; detail: string };

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-project", title: "Curious mind", detail: "Create your first project." },
  { id: "first-lesson", title: "First steps", detail: "Finish your first lesson." },
  { id: "five-lessons", title: "On a roll", detail: "Finish 5 lessons." },
  { id: "ten-reviews", title: "Memory builder", detail: "Review 10 flashcards." },
  { id: "streak-3", title: "Habit formed", detail: "Study 3 days in a row." },
  { id: "explain-80", title: "Explain it back", detail: "Score 80 or more in Explain It Back." },
  { id: "battle-win", title: "Brain athlete", detail: "Win a Brain Battle." },
  { id: "exam-pass", title: "Exam ready", detail: "Pass an exam simulation." },
];

export function levelFor(xp: number) {
  const level = Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1);
  const floor = Math.pow(level - 1, 2) * 100;
  const next = Math.pow(level, 2) * 100;
  return {
    level,
    floor,
    next,
    progress: next > floor ? Math.min(1, Math.max(0, (xp - floor) / (next - floor))) : 1,
  };
}

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

async function unlockAchievements(userId: string, streak: number): Promise<Achievement[]> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { achievements: true } });
  let owned: string[] = [];
  try {
    owned = JSON.parse(user?.achievements || "[]") as string[];
  } catch {
    owned = [];
  }
  const ownedSet = new Set(owned);

  const counts = await db.activity.groupBy({
    by: ["kind"],
    where: { userId },
    _count: { _all: true },
  });
  const count = (kind: string) => counts.find((c) => c.kind === kind)?._count._all ?? 0;

  const explainStrong = await db.activity.count({
    where: { userId, kind: "explain", meta: { contains: '"strong":true' } },
  });
  const examPass = await db.activity.count({
    where: { userId, kind: "exam", meta: { contains: '"passed":true' } },
  });

  const met: Record<string, boolean> = {
    "first-project": count("project") >= 1,
    "first-lesson": count("lesson") >= 1,
    "five-lessons": count("lesson") >= 5,
    "ten-reviews": count("review") >= 10,
    "streak-3": streak >= 3,
    "explain-80": explainStrong >= 1,
    "battle-win": count("battle-win") >= 1,
    "exam-pass": examPass >= 1,
  };

  const fresh = ACHIEVEMENTS.filter((a) => met[a.id] && !ownedSet.has(a.id));
  if (fresh.length === 0) return [];

  await db.user.update({
    where: { id: userId },
    data: { achievements: JSON.stringify([...owned, ...fresh.map((a) => a.id)]) },
  });
  return fresh;
}

export async function awardXp(
  userId: string,
  amount: number,
  kind: string,
  options: { projectId?: string; meta?: Record<string, unknown> } = {},
) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { xp: 0, level: 1, unlocked: [] as Achievement[] };

  const now = new Date();
  const today = dayKey(now);
  const last = user.lastStudyAt ? dayKey(user.lastStudyAt) : null;
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  const streak = last === today ? Math.max(user.streak, 1) : last === yesterday ? user.streak + 1 : 1;

  const updated = await db.user.update({
    where: { id: userId },
    data: { xp: { increment: Math.max(0, Math.round(amount)) }, streak, lastStudyAt: now },
  });

  await db.activity.create({
    data: {
      userId,
      projectId: options.projectId ?? null,
      kind,
      xp: Math.max(0, Math.round(amount)),
      meta: JSON.stringify(options.meta ?? {}),
    },
  });

  const unlocked = await unlockAchievements(userId, updated.streak);
  return { xp: updated.xp, level: levelFor(updated.xp).level, unlocked };
}
