import { NextResponse } from "next/server";
import { auth } from "@/lib/auth-better";
import { toNextJsHandler } from "better-auth/next-js";
import { checkRateLimit } from "@/lib/rate-limit";

const { GET: handleGet, POST: handlePost } = toNextJsHandler(auth);

async function limitIfNeeded(request: Request): Promise<Response | null> {
  const pathname = new URL(request.url).pathname;
  const isSignIn = pathname.endsWith("/sign-in/email");
  const isSignUp = pathname.endsWith("/sign-up/email");
  if (!isSignIn && !isSignUp) return null;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = isSignIn ? `login:${ip}` : `register:${ip}`;
  const limit = isSignIn ? 10 : 5;
  const windowMs = isSignIn ? 15 * 60 * 1000 : 60 * 60 * 1000;

  const result = await checkRateLimit(key, limit, windowMs);
  if (!result.ok) {
    return NextResponse.json(
      { message: "Too many attempts. Try again later." },
      { status: 429 },
    );
  }
  return null;
}

export async function GET(request: Request) {
  return handleGet(request);
}

export async function POST(request: Request) {
  const limited = await limitIfNeeded(request);
  if (limited) return limited;
  return handlePost(request);
}