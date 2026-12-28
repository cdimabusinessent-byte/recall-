"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { schedule, type ReviewRating } from "@/lib/srs";
import { awardXp, type Achievement } from "@/lib/progress";
import { resolveAi } from "@/lib/ai/provider";
import { evaluateExplanation, type Evaluation } from "@/lib/ai/generate";
import { encryptSecret } from "@/lib/crypto";
import { deleteOriginal } from "@/lib/storage";
import { destroySession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { checkRateLimit } from "@/lib/rate-limit";

export type ActionResult = {
  ok: boolean;
  error?: string;
  xp?: number;
  unlocked?: Achievement[];
};

async function ownedLesson(userId: string, lessonId: string) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { project: { select: { id: true, userId: true, title: true } } },
  });
  return lesson && lesson.project.userId === userId ? lesson : null;
}

export async function completeLessonAction(input: { lessonId: string; seconds?: number }) {
  const user = await requireUser();
  const lesson = await ownedLesson(user.id, input.lessonId);
  if (!lesson) return { ok: false, error: "Lesson not found." } satisfies ActionResult;

  const final = await db.lesson.findUnique({ where: { id: lesson.id }, select: { completedAt: true } });
  if (final?.completedAt) {
    return { ok: true, xp: 0, alreadyDone: true };
  }

  await db.lesson.update({ where: { id: lesson.id }, data: { completedAt: new Date() } });
  const minutes = Math.max(1, Math.min(20, Math.round((input.seconds ?? 300) / 60)));
  await db.studySession.create({
    data: { userId: user.id, projectId: lesson.projectId, minutes, xp: 30 },
  });

  const result = await awardXp(user.id, 30, "lesson", { projectId: lesson.projectId });
  revalidatePath("/home");
  revalidatePath(`/projects/${lesson.projectId}`);
  revalidatePath("/progress");
  return { ok: true, xp: 30, unlocked: result.unlocked };
}

export async function reviewCardAction(input: { cardId: string; rating: number }) {
  const user = await requireUser();
  const card = await db.card.findUnique({
    where: { id: input.cardId },
    include: { project: { select: { userId: true } } },
  });
  if (!card || card.project.userId !== user.id) return { ok: false, error: "Card not found." } satisfies ActionResult;

  const rating = (Math.min(4, Math.max(1, Math.round(input.rating))) || 3) as ReviewRating;
  const next = schedule(
    {
      stability: card.stability,
      difficulty: card.difficulty,
      reps: card.reps,
      lapses: card.lapses,
      state: card.state,
      due: card.due,
      lastReview: card.lastReview,
    },
    rating,
  );

  await db.card.update({
    where: { id: card.id },
    data: {
      stability: next.stability,
      difficulty: next.difficulty,
      reps: next.reps,
      lapses: next.lapses,
      state: next.state,
      due: next.due,
      lastReview: next.lastReview,
    },
  });

  const result = await awardXp(user.id, 2, "review", {
    projectId: card.projectId,
    meta: { rating, intervalDays: next.intervalDays },
  });

  revalidatePath("/revision");
  revalidatePath("/home");
  return { ok: true, xp: 2, unlocked: result.unlocked, dueISO: next.due.toISOString(), days: next.intervalDays };
}

export async function recordAttemptAction(input: {
  questionId: string;
  correct: boolean;
  ms?: number;
  mode?: string;
}) {
  const user = await requireUser();
  const question = await db.question.findUnique({
    where: { id: input.questionId },
    include: { project: { select: { userId: true } } },
  });
  if (!question || question.project.userId !== user.id) return { ok: false, error: "Question not found." } satisfies ActionResult;

  await db.attempt.create({
    data: {
      userId: user.id,
      projectId: question.projectId,
      questionId: question.id,
      mode: input.mode ?? "practice",
      correct: Boolean(input.correct),
      ms: Math.max(0, Math.min(600_000, Math.round(input.ms ?? 0))),
    },
  });

  const xp = input.correct ? 5 : 0;
  const result = xp > 0 ? await awardXp(user.id, xp, "attempt", { projectId: question.projectId }) : null;
  return { ok: true, xp, unlocked: result?.unlocked ?? [] } satisfies ActionResult;
}

export async function gradeExplanationAction(input: {
  lessonId: string;
  concept: string;
  reference: string;
  keyPoints: string[];
  explanation: string;
}) {
  const user = await requireUser();
  const lesson = await ownedLesson(user.id, input.lessonId);
  if (!lesson) return { ok: false, error: "Lesson not found." } satisfies ActionResult;
  if (input.explanation.trim().length < 15) {
    return { ok: false, error: "Write at least one full sentence. Explain it like the other person knows nothing." };
  }

  const evaluation: Evaluation = await evaluateExplanation(resolveAi(user), {
    concept: input.concept,
    reference: input.reference,
    explanation: input.explanation,
    keyPoints: input.keyPoints,
  });

  const strong = evaluation.score >= 80;
  const result = await awardXp(user.id, strong ? 15 : 6, "explain", {
    projectId: lesson.projectId,
    meta: { score: evaluation.score, strong },
  });

  revalidatePath("/progress");
  return { ok: true, evaluation, locked: false, xp: strong ? 15 : 6, unlocked: result.unlocked };
}

export async function finishSessionAction(input: {
  mode: "battle" | "exam" | "practice";
  correct: number;
  total: number;
  seconds?: number;
}) {
  const user = await requireUser();
  const total = Math.max(1, Math.round(input.total));
  const correct = Math.min(total, Math.max(0, Math.round(input.correct)));
  const percent = Math.round((correct / total) * 100);

  if (input.mode === "battle") {
    const won = percent >= 80;
    const result = await awardXp(user.id, 10 + correct * 3, won ? "battle-win" : "battle", {
      meta: { correct, total, percent, won },
    });
    revalidatePath("/progress");
    return { ok: true, percent, won, xp: 10 + correct * 3, unlocked: result.unlocked } satisfies ActionResult & {
      percent: number;
      won: boolean;
    };
  }

  if (input.mode === "exam") {
    const passed = percent >= 70;
    const minutes = Math.max(1, Math.round((input.seconds ?? 0) / 60));
    const project = await db.project.findFirst({ where: { userId: user.id } });
    if (project) {
      await db.studySession.create({
        data: { userId: user.id, projectId: project.id, minutes, xp: 20 + correct * 2 },
      });
    }
    const result = await awardXp(user.id, 20 + correct * 2, "exam", { meta: { correct, total, percent, passed } });
    revalidatePath("/progress");
    return { ok: true, percent, passed, xp: 20 + correct * 2, unlocked: result.unlocked } satisfies ActionResult & {
      percent: number;
      passed: boolean;
    };
  }

  const result = await awardXp(user.id, correct * 2, "practice", { meta: { correct, total, percent } });
  revalidatePath("/progress");
  return { ok: true, percent, xp: correct * 2, unlocked: result.unlocked } satisfies ActionResult & { percent: number };
}

export async function saveSettingsAction(_prev: { ok?: boolean; message?: string | null }, formData: FormData) {
  const user = await requireUser();

  const name = String(formData.get("name") ?? "").trim();
  const dailyGoal = Number(formData.get("dailyGoal") ?? 60);
  const provider = String(formData.get("provider") ?? "auto");
  const model = String(formData.get("model") ?? "").trim();
  const apiKey = String(formData.get("apiKey") ?? "").trim();
  const baseUrl = String(formData.get("baseUrl") ?? "").trim();

  const providers = ["auto", "openai", "anthropic", "google", "ollama", "custom", "neon"];
  if (provider !== "auto" && !providers.includes(provider)) {
    return { ok: false, message: "Unknown provider." };
  }
  if (name.length < 2) return { ok: false, message: "Name is too short." };

  const clearAi = provider === "auto";
  let storedKey: string | null = null;
  if (!clearAi) {
    if (apiKey) storedKey = encryptSecret(apiKey);
    else storedKey = user.aiApiKey ?? null;
  }
  await db.user.update({
    where: { id: user.id },
    data: {
      name: name.slice(0, 60),
      dailyGoal: Math.min(240, Math.max(10, Math.round(dailyGoal) || 60)),
      aiProvider: provider,
      aiModel: clearAi ? null : model || null,
      aiApiKey: storedKey,
      aiKeyVersion: clearAi ? 0 : apiKey ? 1 : (user.aiKeyVersion ?? 0),
      aiBaseUrl: clearAi ? null : baseUrl || null,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/home");
  return { ok: true, message: clearAi ? "Saved. Local mode is active." : "Saved. Recall will use this provider." };
}

export async function testAiAction() {
  const user = await requireUser();
  const config = resolveAi(user);
  if (!config) {
    return { ok: false, message: "No provider is set up. Local mode is active. Choose a provider and add a key first." };
  }
  try {
    const response = await fetch(
      config.provider === "neon"
        ? `${config.baseUrl}/v1/models`
        : config.provider === "ollama"
        ? `${config.baseUrl || "http://127.0.0.1:11434"}/api/tags`
        : config.provider === "anthropic"
          ? `${config.baseUrl || "https://api.anthropic.com"}/v1/models`
          : config.provider === "google"
            ? `${config.baseUrl || "https://generativelanguage.googleapis.com"}/v1beta/models?key=${config.apiKey}`
            : `${config.baseUrl || "https://api.openai.com"}/v1/models`,
      {
        headers:
          config.provider === "neon"
            ? { authorization: `Bearer ${config.apiKey}` }
            : config.provider === "anthropic"
            ? { "x-api-key": config.apiKey, "anthropic-version": "2023-06-01" }
            : config.provider === "google"
              ? {}
              : config.apiKey
                ? { authorization: `Bearer ${config.apiKey}` }
                : {},
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!response.ok) {
      const body = await response.text();
      return { ok: false, message: `The provider replied with status ${response.status}. ${body.slice(0, 160)}` };
    }
    if (config.provider === "neon") {
      const data = (await response.json()) as { data?: { id: string; enabled?: boolean }[] };
      const on = (data.data ?? []).filter((model) => model.enabled);
      if (on.length === 0) {
        return {
          ok: false,
          message:
            "The gateway answers, but no model is enabled. Add a card and buy AI Gateway credits in Neon, then test again.",
        };
      }
      return { ok: true, message: `Gateway works. ${on.length} models are enabled. Default: ${config.model}.` };
    }
    return { ok: true, message: `Connection works: ${config.provider} · ${config.model}.` };
  } catch (error) {
    return { ok: false, message: `Could not reach the provider. ${error instanceof Error ? error.message : ""}` };
  }
}

export async function deleteAccountAction() {
  const user = await requireUser();

  const rl = await checkRateLimit(`delete-account:${user.id}`, 3, 60 * 60 * 1000);
  if (!rl.ok) return { ok: false, message: "Too many attempts. Try again later." };

  // Collect stored file keys before the cascade delete removes the rows.
  const materials = await db.material.findMany({
    where: { project: { userId: user.id } },
    select: { storageKey: true },
  });
  await Promise.all(materials.map((m) => (m.storageKey ? deleteOriginal(m.storageKey) : Promise.resolve(false))));

  await db.user.delete({ where: { id: user.id } });
  await destroySession();
  redirect("/");
}
