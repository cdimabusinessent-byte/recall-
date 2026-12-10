// Proves Neon Realtime works: subscribe to a live query, write a row, read the change.
import { createRealtime, rawSql } from "@neon/realtime/server";
import { neon } from "@neondatabase/serverless";

try {
  process.loadEnvFile(".env");
} catch {
  // rely on the real environment
}

const url = process.env.DATABASE_URL;
const database = new URL(url).pathname.replace("/", "") || "neondb";
const sql = neon(url);

const realtime = createRealtime({
  secret: process.env.NEON_REALTIME_SECRET,
  db: database,
  url: process.env.NEON_REALTIME_URL,
});

await sql.query(`INSERT INTO "User" (id, email, name, "passwordHash") VALUES ('rt-check-user', 'rt-check@recall.local', 'Realtime check', 'x') ON CONFLICT (id) DO NOTHING`);
await sql.query(`INSERT INTO "Project" (id, "userId", title, subject, goal, intensity, status, summary, "keyPoints", "generatedBy", "updatedAt") VALUES ('rt-check-1', 'rt-check-user', 'Realtime check', '', 'general', 'balanced', 'processing', '', '[]', 'local', now()) ON CONFLICT (id) DO NOTHING`);
console.log("seed insert ok");

const subscription = await realtime.subscribe(rawSql('SELECT "id", "status" FROM "Project" WHERE "id" = $1', ["rt-check-1"]), {});
console.log("subscribe keys:", Object.keys(subscription).join(", "));

let latest = null;
const read = (value) => {
  if (!value) return null;
  return value.rows ?? value.data ?? value.result ?? value;
};
const onUpdate = (value) => {
  latest = read(value);
  console.log("update:", JSON.stringify(latest).slice(0, 160));
};
if (typeof subscription.onChange === "function") subscription.onChange(onUpdate);
else if (typeof subscription.subscribe === "function") subscription.subscribe(onUpdate);
else console.log("no known subscription callback found");

await new Promise((resolve) => setTimeout(resolve, 2500));
console.log("initial:", JSON.stringify(read(subscription.data ?? subscription.rows ?? subscription.value)).slice(0, 160));

await sql.query(`UPDATE "Project" SET "status" = 'ready' WHERE "id" = 'rt-check-1'`);
console.log("wrote status=ready");

await new Promise((resolve) => setTimeout(resolve, 4000));
const seen = JSON.stringify(latest ?? subscription.data ?? {});
console.log(seen.includes("ready") ? "PASS  Realtime delivered the change" : `FAIL  no change seen: ${seen.slice(0, 200)}`);

await sql.query(`DELETE FROM "Project" WHERE "id" = 'rt-check-1'`);
await sql.query(`DELETE FROM "User" WHERE "id" = 'rt-check-user'`);
if (typeof subscription.close === "function") subscription.close();
realtime.close?.();
process.exit(0);
