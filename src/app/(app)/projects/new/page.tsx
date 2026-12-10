import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectForm } from "@/components/project-form";

export const metadata = { title: "New project — Recall" };
export const maxDuration = 300;

export default function NewProjectPage() {
  return (
    <div className="space-y-6">
      <header>
        <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> Projects
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight md:text-3xl">New project</h1>
        <p className="mt-1 text-sm text-muted">
          Give Recall your material. It will read the text and build short lessons, cards and practice from it.
        </p>
      </header>
      <ProjectForm />
    </div>
  );
}
