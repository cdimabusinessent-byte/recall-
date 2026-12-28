import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { resolveAi } from "@/lib/ai/provider";
import {
  TUTOR_MODES,
  loadTutorContext,
  saveMessage,
  streamTutorAnswer,
  type TutorMode,
} from "@/lib/ai/tutor";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MODE_IDS = TUTOR_MODES.map((m) => m.id) as string[];

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });

  const rl = await checkRateLimit(`tutor:${user.id}`, 60, 60 * 60 * 1000);
  if (!rl.ok) return Response.json({ error: "Too many requests. Try again later." }, { status: 429 });

  let payload: { projectId?: string; question?: string; mode?: string };
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  const projectId = String(payload.projectId ?? "");
  const question = String(payload.question ?? "").trim().slice(0, 4000);
  const mode = (MODE_IDS.includes(String(payload.mode)) ? payload.mode : "ask") as TutorMode;

  if (!projectId || !question) {
    return Response.json({ error: "Choose a project and type a question." }, { status: 400 });
  }

  const project = await db.project.findFirst({
    where: { id: projectId, userId: user.id },
    select: { id: true, title: true, goal: true },
  });
  if (!project) return Response.json({ error: "Project not found." }, { status: 404 });

  const history = await db.message.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
    take: 10,
    select: { role: true, content: true },
  });

  const context = await loadTutorContext(projectId, question);
  await saveMessage(projectId, "user", question, mode);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let full = "";
      const send = (data: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      try {
        for await (const delta of streamTutorAnswer({
          config: resolveAi(user),
          projectId,
          projectTitle: project.title,
          goal: project.goal,
          question,
          mode,
          weakTopics: context.weakTopics,
          history: history
            .filter((m) => m.role === "user" || m.role === "assistant")
            .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
          sources: context.sources,
        })) {
          full += delta;
          send({ delta });
        }
        await saveMessage(projectId, "assistant", full, mode);
      } catch {
        send({ error: "The tutor could not answer. Try again in a moment." });
      }
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
