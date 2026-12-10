// Pushes the Prisma schema to Neon over HTTPS (port 443).
// Use this when port 5432 is blocked, or on a host that only allows HTTPS.
import { execSync } from "node:child_process";
import { neon } from "@neondatabase/serverless";

try {
  process.loadEnvFile(".env");
} catch {
  // no .env file: rely on the real environment
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

let ddl;
try {
  ddl = execSync("npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
} catch {
  ddl = execSync("npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

const cleaned = ddl
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n");

const statements = cleaned
  .split(";")
  .map((statement) => statement.trim())
  .filter(Boolean);

const sql = neon(url);
let applied = 0;
for (const statement of statements) {
  if (/^(CREATE|ALTER|DROP|COMMENT|SET|DO|INSERT|GRANT)/i.test(statement) === false) continue;
  try {
    await sql.query(statement);
    applied++;
  } catch (error) {
    const message = String(error?.message ?? error);
    if (/already exists|duplicate/i.test(message)) continue;
    console.error("Failed:", statement.slice(0, 120), "\n", message);
    process.exit(1);
  }
}

const rows = await sql.query(
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
);
console.log(`Applied ${applied} statements.`);
console.log("Tables:", rows.map((row) => row.table_name).join(", "));
