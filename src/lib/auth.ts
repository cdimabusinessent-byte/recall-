import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth-better";
import { db } from "./db";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  xp: number;
  streak: number;
  dailyGoal: number;
  lastStudyAt: Date | null;
  aiProvider: string;
  aiModel: string | null;
  aiApiKey: string | null;
  aiKeyVersion: number;
  aiBaseUrl: string | null;
  achievements: string;
  createdAt: Date;
};

export async function getUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user) return null;
  return user as SessionUser;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function destroySession() {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // ignore
  }
}