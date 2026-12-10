import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check, Sparkles } from "lucide-react";
import { getUser } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Create account — Recall" };

export default async function RegisterPage() {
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
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-5 py-10 md:grid-cols-2">
        <div className="hidden md:block">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Your first lesson is <span className="text-accent">a few minutes away.</span>
          </h1>
          <p className="mt-4 text-muted">
            Add a file or paste your notes. Recall builds short lessons, cards and practice from your own material.
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            {[
              "No credit card. No AI key needed to start.",
              "Your files stay in your private account.",
              "Simple explanations first, details later.",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <Check size={16} className="mt-0.5 shrink-0 text-success" />
                <span className="text-muted">{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink md:hidden">
            <ArrowLeft size={15} /> Back to home
          </Link>
          <div className="card p-6 md:p-8">
            <h2 className="text-2xl font-bold tracking-tight">Create your account</h2>
            <p className="mb-6 mt-1 text-sm text-muted">It takes one minute.</p>
            <AuthForm mode="register" />
          </div>
        </div>
      </main>
    </div>
  );
}
