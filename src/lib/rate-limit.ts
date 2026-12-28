import "server-only";
import { db } from "./db";

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterMs: number };

export async function checkRateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);

  const existing = await db.rateLimit.findUnique({ where: { key } });

  if (!existing || existing.resetAt <= now) {
    await db.rateLimit.upsert({
      where: { key },
      update: { count: 1, resetAt },
      create: { key, count: 1, resetAt },
    });
    return { ok: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  if (existing.count >= limit) {
    return { ok: false, remaining: 0, retryAfterMs: existing.resetAt.getTime() - now.getTime() };
  }

  await db.rateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
  return { ok: true, remaining: limit - existing.count - 1, retryAfterMs: 0 };
}

export function clientKey(prefix: string, id: string) {
  return `${prefix}:${id}`;
}