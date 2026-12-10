"use client";

import { useActionState, useRef, useState } from "react";
import { AlertCircle, FileText, Loader2, UploadCloud, X } from "lucide-react";
import { createProjectAction, type CreateState } from "@/app/actions/project";

const GOALS = [
  { id: "understand", label: "Understand it deeply", hint: "A steady path from the basics to the details." },
  { id: "exam", label: "Pass an exam", hint: "Focus on likely questions and key terms." },
  { id: "seminar", label: "Discuss it in class", hint: "Key terms, scenarios and talking points." },
  { id: "speech", label: "Give a talk", hint: "Build a clear opening, points and closing." },
  { id: "general", label: "Just learn it", hint: "A simple, general study path." },
];

const INTENSITIES = [
  { id: "relaxed", label: "Relaxed", hint: "A few minutes a day" },
  { id: "balanced", label: "Balanced", hint: "Steady progress" },
  { id: "intense", label: "Intense", hint: "Test soon" },
];

const MAX_BYTES = 4 * 1024 * 1024;

function sizeLabel(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProjectForm() {
  const [state, formAction, pending] = useActionState<CreateState, FormData>(createProjectAction, {});
  const [goal, setGoal] = useState("understand");
  const [files, setFiles] = useState<{ name: string; size: number }[]>([]);
  const [tooBig, setTooBig] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function readFiles(list: FileList | null) {
    if (!list) return;
    const all = Array.from(list);
    const allowed = all.filter((file) => file.size <= MAX_BYTES);
    const blocked = all.filter((file) => file.size > MAX_BYTES);
    setTooBig(blocked.map((file) => file.name));
    if (blocked.length > 0 && inputRef.current) {
      const kept = new DataTransfer();
      allowed.forEach((file) => kept.items.add(file));
      inputRef.current.files = kept.files;
    }
    setFiles(allowed.map((file) => ({ name: file.name, size: file.size })));
  }

  return (
    <form action={formAction} className="space-y-5">
      <div className="card p-5 md:p-6">
        <h2 className="section-title">1. What are you studying?</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="title">
              Project title
            </label>
            <input id="title" name="title" className="input" placeholder="Biology — Cells and energy" required maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="subject">
              Subject (optional)
            </label>
            <input id="subject" name="subject" className="input" placeholder="Biology" maxLength={80} />
          </div>
          <div>
            <label className="label" htmlFor="goal">
              What is the goal?
            </label>
            <select
              id="goal"
              name="goal"
              className="input"
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
            >
              {GOALS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-muted">{GOALS.find((g) => g.id === goal)?.hint}</p>
          </div>

          {goal === "exam" ? (
            <div>
              <label className="label" htmlFor="examDate">
                Exam date (optional)
              </label>
              <input id="examDate" name="examDate" type="date" className="input" />
            </div>
          ) : null}

          {goal === "exam" || goal === "speech" || goal === "seminar" ? (
            <div className={goal === "exam" ? "sm:col-span-2" : ""}>
              <label className="label" htmlFor="goalDetail">
                {goal === "exam" ? "Exam name or topics" : goal === "speech" ? "Talk title or audience" : "Seminar topic"}
              </label>
              <input
                id="goalDetail"
                name="goalDetail"
                className="input"
                placeholder={goal === "exam" ? "Midterm 2 — chapters 4 to 7" : "10-minute talk for my class"}
                maxLength={200}
              />
            </div>
          ) : null}

          <div className="sm:col-span-2">
            <span className="label">Study pace</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {INTENSITIES.map((option, index) => (
                <label
                  key={option.id}
                  className="flex cursor-pointer items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
                >
                  <input type="radio" name="intensity" value={option.id} defaultChecked={index === 1} className="mt-1 accent-[var(--accent)]" />
                  <span>
                    <span className="block font-semibold">{option.label}</span>
                    <span className="block text-xs text-muted">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card p-5 md:p-6">
        <h2 className="section-title">2. Add your material</h2>
        <p className="mt-1 text-sm text-muted">Add one or more sources. More sources make a better path.</p>

        <div
          className={`mt-4 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            dragging ? "border-accent bg-accent-soft" : "border-line bg-surface-2"
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (inputRef.current && event.dataTransfer.files.length > 0) {
              inputRef.current.files = event.dataTransfer.files;
              readFiles(event.dataTransfer.files);
            }
          }}
        >
          <input
            ref={inputRef}
            id="files"
            name="files"
            type="file"
            multiple
            className="sr-only"
            onChange={(event) => readFiles(event.target.files)}
          />
          <UploadCloud size={26} className="mx-auto text-accent" />
          <p className="mt-2 text-sm font-semibold">Drag files here, or choose files</p>
          <button type="button" className="btn btn-secondary mt-3" onClick={() => inputRef.current?.click()}>
            <FileText size={16} /> Choose files
          </button>
          <p className="mt-2 text-xs text-muted">PDF, DOCX, TXT, MD, RTF, CSV, XLSX. Max 4 MB per upload.</p>
        </div>

        {tooBig.length > 0 ? (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>
              {tooBig.join(", ")} {tooBig.length === 1 ? "is" : "are"} over 4 MB and will not upload. Split the file,
              or paste the text.
            </span>
          </p>
        ) : null}

        {files.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {files.map((file) => (
              <li key={file.name} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <FileText size={15} className="shrink-0 text-muted" />
                  <span className="truncate">{file.name}</span>
                </span>
                <span className="shrink-0 text-xs text-muted">{sizeLabel(file.size)}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="url">
              Add a web link (optional)
            </label>
            <input id="url" name="url" type="url" className="input" placeholder="https://example.com/article" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="pastedText">
              Or paste text
            </label>
            <textarea
              id="pastedText"
              name="pastedText"
              className="input min-h-32 resize-y"
              placeholder="Paste your notes, a transcript, or any text you want to learn."
            />
          </div>
        </div>

        <p className="mt-3 text-xs text-muted">
          PowerPoint, audio and images cannot be read yet. Export slides to PDF, or paste a transcript. Recall will tell
          you in the project if a file could not be read.
        </p>

        {state?.error ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {state.error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : null}
            {pending ? "Reading your material…" : "Build my lessons"}
          </button>
          {pending ? <span className="text-xs text-muted">Large files can take a moment. Keep this page open.</span> : null}
        </div>
      </div>
    </form>
  );
}
