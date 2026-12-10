import Link from "next/link";
import { LogOut, Settings, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { levelFor } from "@/lib/progress";
import { logoutAction } from "@/app/actions/auth";
import { AppNav } from "@/components/app-nav";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { level } = levelFor(user.xp);

  return (
    <div className="min-h-screen md:flex">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface px-3 py-4 md:flex">
        <Link href="/home" className="mb-6 flex items-center gap-2 px-2 font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-accent-text">
            <Sparkles size={16} />
          </span>
          Recall
        </Link>

        <AppNav />

        <div className="mt-auto space-y-3 pt-4">
          <div className="rounded-xl border border-line bg-surface-2 p-3">
            <div className="flex items-center justify-between">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <span className="badge badge-accent">Lv {level}</span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {user.xp} XP · {user.streak} day streak
            </p>
          </div>
          <div className="flex gap-2">
            <ThemeToggle compact />
            <Link href="/settings" className="btn btn-secondary flex-1" aria-label="Settings">
              <Settings size={16} />
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="btn btn-secondary" aria-label="Log out" title="Log out">
                <LogOut size={16} />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen w-full flex-col md:pl-60">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 md:hidden">
          <Link href="/home" className="flex items-center gap-2 font-bold">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-accent-text">
              <Sparkles size={14} />
            </span>
            Recall
          </Link>
          <div className="flex items-center gap-1.5">
            <span className="badge">
              {user.xp} XP · {user.streak}d
            </span>
            <ThemeToggle compact />
            <Link href="/settings" className="btn btn-secondary px-2.5 py-1.5" aria-label="Settings">
              <Settings size={15} />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 md:px-8 md:pb-10 md:pt-8">{children}</main>
      </div>

      <AppNav variant="mobile" />
    </div>
  );
}
