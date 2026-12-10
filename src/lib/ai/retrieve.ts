import "server-only";
import { db } from "../db";

const STOP = new Set(
  "a an the and or but if then than that this these those is are was were be been being do does did have has had i you he she it we they me my your our their of to in on at for with about from as by not no can could should would will just what why how when where which who whom very much more most some any all also".split(
    /\s+/,
  ),
);

function terms(query: string) {
  return [...new Set((query.toLowerCase().match(/[a-z0-9][a-z0-9'-]{2,}/g) ?? []).filter((w) => !STOP.has(w)))];
}

export type SourceSnippet = { id: string; content: string; score: number };

export async function retrieveContext(projectId: string, query: string, limit = 5): Promise<SourceSnippet[]> {
  const chunks = await db.chunk.findMany({
    where: { projectId },
    orderBy: { idx: "asc" },
    take: 400,
    select: { id: true, content: true },
  });
  if (chunks.length === 0) return [];

  const queryTerms = terms(query);
  if (queryTerms.length === 0) {
    return chunks.slice(0, limit).map((c) => ({ ...c, score: 0 }));
  }

  const scored = chunks.map((chunk) => {
    const haystack = chunk.content.toLowerCase();
    let score = 0;
    for (const term of queryTerms) {
      const occurrences = haystack.split(term).length - 1;
      if (occurrences > 0) score += Math.min(3, occurrences);
    }
    if (haystack.includes(query.toLowerCase().trim())) score += 4;
    return { ...chunk, score };
  });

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
