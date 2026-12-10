"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { deleteProjectAction } from "@/app/actions/project";

export function AutoRefresh({ active, ms = 3000 }: { active: boolean; ms?: number }) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), ms);
    return () => clearInterval(timer);
  }, [active, ms, router]);

  return null;
}

export function DeleteProjectButton({ projectId }: { projectId: string }) {
  return (
    <details className="relative">
      <summary className="btn btn-secondary list-none [&::-webkit-details-marker]:hidden">Delete</summary>
      <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-line bg-surface p-3 shadow-lg">
        <p className="text-sm font-semibold">Delete this project?</p>
        <p className="mt-1 text-xs text-muted">Lessons, cards and progress in it are removed. This cannot be undone.</p>
        <form action={deleteProjectAction} className="mt-3">
          <input type="hidden" name="projectId" value={projectId} />
          <button type="submit" className="btn w-full bg-danger text-white">
            Yes, delete it
          </button>
        </form>
      </div>
    </details>
  );
}
