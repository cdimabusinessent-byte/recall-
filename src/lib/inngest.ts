import { Inngest } from "inngest";

export const inngest = new Inngest({ id: "recall", name: "Recall" });

// A placeholder function so the serve endpoint has at least one function.
// The real pipeline split lives in src/lib/pipeline-inngest.ts (to be added).
export const helloFunction = inngest.createFunction(
  { id: "hello", triggers: [{ event: "recall/hello" }] },
  async ({ event, step }) => {
    await step.run("log", async () => {
      console.log("hello", (event as { data?: unknown }).data);
      return "ok";
    });
    return { ok: true };
  },
);