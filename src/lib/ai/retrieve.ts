import "server-only";
import { db } from "../db";
import { embedTexts } from "./embeddings";

const STOP = new Set(
  "a an the and or but if then than that this these those is are was were be been being do does did have has had i you he she it we they me my your our their of to in on at for with about from as by not no can could should would will just what why how when where which who whom very much more most some any all also".split(
    /\s+/,
  ),
);

function terms(query: string) {
  return [...new Set((query.toLowerCase().match(/[a-z0-9][a-z0-9'-]{2,}/g) ?? []).filter((w) => !STOP.has(w)))];
}

export type SourceSnippet = { id: string; content: string; score: number };

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function parseVector(text: string | null): number[] | null {
  if (!text) return null;
  const trimmed = text.trim().replace(/^\[/, "").replace(/\]$/, "");
  if (!trimmed) return null;
  const parts = trimmed.split(",");
  const nums = parts.map((p) => Number(p.trim()));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  return nums;
}

export async function retrieveContext(projectId: string, query: string, limit = 5): Promise<SourceSnippet[]> {
  const chunks = await db.chunk.findMany({
    where: { projectId },
    orderBy: { idx: "asc" },
    take: 400,
    select: { id: true, content: true },
  });
  if (chunks.length === 0) return [];

  const queryTerms = terms(query);
  const scored = chunks.map((chunk) => {
    const haystack = chunk.content.toLowerCase();
    let score = 0;
    for (const term of queryTerms) {
      const occurrences = haystack.split(term).length - 1;
      if (occurrences > 0) score += Math.min(3, occurrences);
    }
    if (query.trim() && haystack.includes(query.toLowerCase().trim())) score += 4;
    return { ...chunk, score };
  });

  // Try semantic retrieval when an embedding provider is available.
  let queryVector: number[] | null = null;
  try {
    const vectors = await embedTexts([query]);
    if (vectors && vectors[0]) queryVector = vectors[0];
  } catch {
    queryVector = null;
  }

  if (queryVector) {
    // Load stored embeddings via raw SQL (Prisma cannot read the vector column).
    const rows = (await db.$queryRawUnsafe(
      `SELECT id, embedding::text AS emb FROM "Chunk" WHERE "projectId" = $1`,
      projectId,
    )) as { id: string; emb: string | null }[];
    const embMap = new Map<string, number[]>();
    for (const row of rows) {
      const v = parseVector(row.emb);
      if (v) embMap.set(row.id, v);
    }

    if (embMap.size > 0) {
      const maxKeyword = Math.max(1, ...scored.map((s) => s.score));
      const blended = scored.map((s) => {
        const v = embMap.get(s.id);
        const cos = v ? cosine(queryVector, v) : 0;
        const kwNorm = s.score / maxKeyword;
        const score = embMap.has(s.id) ? 0.65 * cos + 0.35 * kwNorm : 0.35 * kwNorm;
        return { ...s, score };
      });
      const ranked = blended.sort((a, b) => b.score - a.score);
      const top = ranked.slice(0, limit);
      if (top.some((s) => s.score > 0)) return top;
    }
  }

  // Keyword fallback.
  const ranked = scored.filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
  if (ranked.length === 0) return chunks.slice(0, limit).map((c) => ({ ...c, score: 0 }));
  return ranked.slice(0, limit);
}

export function bestSentences(text: string, query: string, count = 4) {
  const sentences = text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40);
  const queryTerms = terms(query);
  const scored = sentences.map((sentence) => {
    const haystack = sentence.toLowerCase();
    const score = queryTerms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
    return { sentence, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((s) => s.sentence);
}