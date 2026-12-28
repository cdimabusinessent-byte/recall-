"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth-better";

export async function logoutAction() {
  const hdrs = await headers();
  try {
    await auth.api.signOut({ headers: hdrs });
  } catch {
    // ignore
  }
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  jar.delete("better-auth.session_token");
  redirect("/");
}