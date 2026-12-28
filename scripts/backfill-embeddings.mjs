// Backfills embeddings for chunks that do not have one yet.
// Requires OPENAI_API_KEY in .env. Run: node scripts/backfill-embeddings.mjs
import { neon } from "@neondatabase/serverless";

try { process.loadEnvFile(".env"); } catch {}

const url = process.env.DATABASE_URL;
const apiKey = process.env.OPENAI_API_KEY;
if (!url) { console.error("DATABASE_URL missing"); process.exit(1); }
if (!apiKey) { console.error("OPENAI_API_KEY missing; nothing to do"); process.exit(0); }

const sql = neon(url);
const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/+$/, "");

async function embedBatch(texts) {
  const res = await fetch(`${base}/v1/embeddings`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: "text-embedding-3-small", input: texts }),
  });
  if (!res.ok) throw new Error(`embed failed: ${res.status}`);
  const data = await res.json();
  return data.data.map((d) => d.embedding);
}

const rows = await sql.query(`SELECT id, content FROM "Chunk" WHERE embedding IS NULL`);
console.log(`chunks to backfill: ${rows.length}`);
const batchSize = 64;
for (let i = 0; i < rows.length; i += batchSize) {
  const batch = rows.slice(i, i + batchSize);
  const vectors = await embedBatch(batch.map((r) => r.content));
  for (let j = 0; j < batch.length; j++) {
    const vec = `[${vectors[j].join(",")}]`;
    await sql.query(`UPDATE "Chunk" SET embedding = $1::vector WHERE id = $2`, vec, batch[j].id);
  }
  console.log(`done ${Math.min(i + batchSize, rows.length)}/${rows.length}`);
}
console.log("backfill complete");