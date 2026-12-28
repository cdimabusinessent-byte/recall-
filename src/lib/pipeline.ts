import "server-only";
import { db } from "./db";
import { chunkText, extractFile, extractUrl } from "./extract";
import { generateCurriculum } from "./ai/generate";
import { resolveAi } from "./ai/provider";
import { embedTexts, toVectorLiteral } from "./ai/embeddings";
import { putOriginal, safeFileName } from "./storage";

export type IngestInput = {
  title: string;
  subject: string;
  goal: string;
  goalDetail?: string;
  examDate?: Date | null;
  intensity: string;
  pastedText?: string;
  url?: string;
  files: File[];
};

export async function createProjectWithMaterials(userId: string, input: IngestInput) {
  const project = await db.project.create({
    data: {
      userId,
      title: input.title,
      subject: input.subject,
      goal: input.goal,
      goalDetail: input.goalDetail || null,
      examDate: input.examDate ?? null,
      intensity: input.intensity,
      status: "processing",
    },
  });

  const warnings: string[] = [];
  const texts: string[] = [];
  let index = 0;

  const addText = async (params: {
    name: string;
    kind: string;
    size: number;
    text: string;
    materialWarnings: string[];
  }): Promise<string | null> => {
    if (!params.text.trim()) {
      await db.material.create({
        data: {
          projectId: project.id,
          name: params.name,
          kind: params.kind,
          size: params.size,
          status: "failed",
          error: params.materialWarnings.join(" ") || "No readable text found.",
        },
      });
      warnings.push(...params.materialWarnings);
      return null;
    }

    const material = await db.material.create({
      data: {
        projectId: project.id,
        name: params.name,
        kind: params.kind,
        size: params.size,
        status: params.materialWarnings.length ? "partial" : "ready",
        error: params.materialWarnings.join(" ") || null,
        chars: params.text.length,
      },
    });

    const chunks = chunkText(params.text);
    await db.chunk.createMany({
      data: chunks.map((content, i) => ({
        projectId: project.id,
        materialId: material.id,
        idx: index++,
        content,
      })),
    });

    texts.push(params.text);
    warnings.push(...params.materialWarnings);
    return material.id;
  };

  if (input.pastedText?.trim()) {
    await addText({
      name: "Pasted text",
      kind: "text",
      size: input.pastedText.length,
      text: input.pastedText,
      materialWarnings: [],
    });
  }

  if (input.url?.trim()) {
    const extracted = await extractUrl(input.url.trim());
    await addText({
      name: input.url.trim().slice(0, 180),
      kind: extracted.kind,
      size: 0,
      text: extracted.text,
      materialWarnings: extracted.warnings,
    });
  }

  for (const file of input.files) {
    if (file.size === 0) continue;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extracted = await extractFile(file);
    const materialId = await addText({
      name: file.name,
      kind: extracted.kind,
      size: file.size,
      text: extracted.text,
      materialWarnings: extracted.warnings,
    });
    if (materialId) {
      const key = `originals/${project.id}/${materialId}-${safeFileName(file.name)}`;
      const stored = await putOriginal(key, bytes, file.type);
      if (stored) {
        await db.material.update({ where: { id: materialId }, data: { storageKey: key } });
      }
    }
  }

  const totalText = texts.join("\n\n");

  if (totalText.trim().length < 200) {
    await db.project.update({
      where: { id: project.id },
      data: {
        status: "error",
        summary:
          warnings[0] ??
          "Not enough readable text to build lessons. Add another file, or paste the text of your material.",
      },
    });
    return { projectId: project.id, warnings, textLength: totalText.length };
  }

  // Best-effort semantic embeddings for retrieval. Runs only when an OpenAI key
  // is available; otherwise retrieval falls back to keyword matching.
  try {
    const unembedded = await db.chunk.findMany({
      where: { projectId: project.id },
      select: { id: true, content: true },
    });
    if (unembedded.length > 0) {
      const vectors = await embedTexts(unembedded.map((c) => c.content));
      if (vectors) {
        for (let i = 0; i < unembedded.length; i++) {
          await db.$executeRawUnsafe(
            `UPDATE "Chunk" SET embedding = $1::vector WHERE id = $2`,
            toVectorLiteral(vectors[i]),
            unembedded[i].id,
          );
        }
      }
    }
  } catch (error) {
    console.warn("[pipeline] embedding step failed", error);
  }

  return { projectId: project.id, warnings, textLength: totalText.length, text: totalText };
}

export async function buildCurriculumForProject(projectId: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: { user: true, chunks: { orderBy: { idx: "asc" } } },
  });
  if (!project) return { ok: false, error: "Project not found." };

  const text = project.chunks.map((chunk) => chunk.content).join("\n\n");

  try {
    await db.project.update({ where: { id: projectId }, data: { status: "processing" } });

    const config = resolveAi(project.user);
    const curriculum = await generateCurriculum(config, {
      title: project.title,
      goal: project.goal,
      goalDetail: project.goalDetail,
      text,
    });

    if (curriculum.lessons.length === 0) {
      await db.project.update({
        where: { id: projectId },
        data: { status: "error", summary: curriculum.summary || "The material could not be organised into lessons." },
      });
      return { ok: false, error: curriculum.summary };
    }

    const doneTitles = new Set(
      (
        await db.lesson.findMany({
          where: { projectId, completedAt: { not: null } },
          select: { title: true },
        })
      ).map((lesson) => lesson.title),
    );

    // A hosted build writes many rows over one connection. Keep the transaction open long enough.
    await db.$transaction(async (tx) => {
      await tx.lesson.deleteMany({ where: { projectId } });
      await tx.module.deleteMany({ where: { projectId } });
      await tx.card.deleteMany({ where: { projectId } });
      await tx.question.deleteMany({ where: { projectId } });

      const moduleIds = new Map<string, string>();
      let lessonIndex = 0;

      for (const draft of curriculum.lessons) {
        let moduleId = moduleIds.get(draft.moduleTitle);
        if (!moduleId) {
          const moduleCount = moduleIds.size;
          const created = await tx.module.create({
            data: {
              projectId,
              title: draft.moduleTitle,
              summary: draft.moduleSummary,
              idx: moduleCount,
            },
          });
          moduleId = created.id;
          moduleIds.set(draft.moduleTitle, moduleId);
        }

        const lesson = await tx.lesson.create({
          data: {
            projectId,
            moduleId,
            title: draft.title,
            idx: lessonIndex++,
            minutes: draft.minutes,
            difficulty: draft.difficulty,
            steps: JSON.stringify(draft.steps),
            summary: draft.summary,
            completedAt: doneTitles.has(draft.title) ? new Date() : null,
          },
        });

        const cards = draft.cards
          .filter((card) => card.front.trim() && card.back.trim())
          .slice(0, 5);
        if (cards.length > 0) {
          await tx.card.createMany({
            data: cards.map((card) => ({
              projectId,
              lessonId: lesson.id,
              front: card.front,
              back: card.back,
              source: card.source ?? null,
            })),
          });
        }

        const questions = draft.questions.slice(0, 5);
        if (questions.length > 0) {
          await tx.question.createMany({
            data: questions.map((question) => ({
              projectId,
              lessonId: lesson.id,
              type: question.type,
              prompt: question.prompt,
              options: JSON.stringify(question.options),
              answer: question.answer,
              explanation: question.explanation,
              difficulty: question.difficulty,
              topic: question.topic || draft.title,
              sourceRef: question.sourceRef ?? null,
            })),
          });
        }
      }

      await tx.project.update({
        where: { id: projectId },
        data: {
          status: "ready",
          summary: curriculum.summary,
          keyPoints: JSON.stringify(curriculum.keyPoints),
          generatedBy: curriculum.generatedBy,
        },
      });
    }, { maxWait: 15_000, timeout: 60_000 });

    return { ok: true };
  } catch (error) {
    console.error("[pipeline] curriculum build failed", error);
    await db.project.update({
      where: { id: projectId },
      data: {
        status: "error",
        summary: "Building the lessons failed. Your files are safe. Open the project and try Build curriculum again.",
      },
    });
    return { ok: false, error: "Build failed." };
  }
}
