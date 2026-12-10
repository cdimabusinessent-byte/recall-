import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { getUser } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Log in — Recall" };

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect("/home");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-accent-text">
            <Sparkles size={16} />
          </span>
          Recall
        </Link>
        <ThemeToggle compact />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
        <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> Back to home
        </Link>
        <div className="card p-6 md:p-8">
          <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="mb-6 mt-1 text-sm text-muted">Pick up where you stopped.</p>
          <AuthForm mode="login" />
        </div>
      </main>
    </div>
  );
}
