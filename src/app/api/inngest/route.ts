import { serve } from "inngest/next";
import { inngest, helloFunction } from "@/lib/inngest";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [helloFunction],
});