// Checks each Neon service with one real request. Prints the status of each.
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

try {
  process.loadEnvFile(".env");
} catch {
  // rely on the real environment
}

const results = [];
function report(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`);
}

async function checkPostgres() {
  try {
    const { neon: http } = await import("@neondatabase/serverless");
    const sql = http(process.env.DATABASE_URL);
    const rows = await sql.query("SELECT now()::text AS now, count(*)::int AS tables FROM information_schema.tables WHERE table_schema = 'public'");
    report("Postgres", true, `${rows[0].tables} tables, server time ${rows[0].now}`);
  } catch (error) {
    report("Postgres", false, String(error?.message ?? error));
  }
}

async function checkStorage() {
  try {
    const files = new Files({ adapter: neon({ bucket: "uploads" }) });
    const key = `checks/hello-${Date.now()}.txt`;
    await files.upload(key, new TextEncoder().encode("recall storage check"), { contentType: "text/plain" });
    const downloaded = await files.download(key);
    const text =
      typeof downloaded?.text === "function"
        ? await downloaded.text()
        : downloaded instanceof Uint8Array
          ? new TextDecoder().decode(downloaded)
          : await new Response(downloaded?.body ?? downloaded).text();
    const listed = await files.list({ prefix: "checks/" });
    const items = Array.isArray(listed) ? listed : (listed?.files ?? listed?.entries ?? []);
    const found = items.some((item) => String(item?.key ?? item?.name ?? item ?? "").includes("hello-"));
    report(
      "Object Storage",
      text.includes("recall storage check"),
      `upload+download ${key}: "${text.slice(0, 40)}", listed=${found} of ${items.length}`,
    );
  } catch (error) {
    report("Object Storage", false, String(error?.message ?? error));
  }
}

async function checkGateway() {
  const base = process.env.NEON_AI_GATEWAY_BASE_URL;
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  try {
    const response = await fetch(`${base}/v1/models`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20_000),
    });
    const data = await response.json().catch(() => null);
    const models = data?.data ?? [];
    const enabled = models.filter((model) => model.enabled).length;
    report("AI Gateway", response.ok, `HTTP ${response.status}, ${models.length} models, ${enabled} enabled`);
    if (response.ok && enabled > 0) {
      const call = await fetch(`${base}/v1/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: models.find((model) => model.enabled).id,
          messages: [{ role: "user", content: "Say the word ready." }],
          max_tokens: 20,
        }),
        signal: AbortSignal.timeout(60_000),
      });
      const text = await call.text();
      report("AI Gateway chat", call.ok, `HTTP ${call.status} ${text.slice(0, 120)}`);
    }
  } catch (error) {
    report("AI Gateway", false, String(error?.message ?? error));
  }
}

async function checkAuth() {
  try {
    const response = await fetch(`${process.env.NEON_AUTH_BASE_URL}/ok`, { signal: AbortSignal.timeout(15_000) });
    report("Neon Auth", response.ok, `HTTP ${response.status} ${(await response.text()).slice(0, 40)}`);
  } catch (error) {
    report("Neon Auth", false, String(error?.message ?? error));
  }
}

async function checkFunctions() {
  const suffix = process.env.NEON_FUNCTION_HOST_SUFFIX;
  const url = `https://${process.env.NEON_BRANCH_ID}-hello${suffix}/`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    report("Functions", response.ok, `HTTP ${response.status} ${(await response.text()).slice(0, 60)}`);
  } catch (error) {
    report("Functions", false, `${url} ${String(error?.message ?? error)}`);
  }
}

async function checkRealtime() {
  const url = process.env.NEON_REALTIME_URL;
  const WS = (await import("ws")).default;
  await new Promise((resolve) => {
    const socket = new WS(url, { handshakeTimeout: 15_000 });
    const done = (ok, detail) => {
      report("Realtime", ok, detail);
      socket.terminate();
      resolve();
    };
    socket.on("open", () => done(true, `WebSocket open at ${new URL(url).host}`));
    socket.on("unexpected-response", (_req, res) => done(false, `HTTP ${res.statusCode}`));
    socket.on("error", (error) => done(false, String(error?.message ?? error)));
    setTimeout(() => done(false, "no response in 15s"), 15_000);
  });
}

await checkPostgres();
await checkStorage();
await checkGateway();
await checkAuth();
await checkFunctions();
// Realtime is checked by scripts/check-realtime.mjs, which needs its own subscription.

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} services passed.`);
