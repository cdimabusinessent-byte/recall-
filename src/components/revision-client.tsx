"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Eye, Loader2, Repeat2, Sparkles } from "lucide-react";
import { reviewCardAction } from "@/app/actions/study";

export type ReviewCard = {
  id: string;
  front: string;
  back: string;
  source: string | null;
  projectId: string;
  projectTitle: string;
  state: string;
  ratings: { rating: number; label: string; days: number }[];
};

const TONE: Record<number, string> = {
  1: "border-danger/40 hover:bg-danger-soft text-danger",
  2: "border-warn/40 hover:bg-warn-soft text-warn",
  3: "border-line hover:bg-surface-2 text-ink",
  4: "border-success/40 hover:bg-success-soft text-success",
};

function intervalLabel(days: number) {
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

export function RevisionClient({ cards, nextDueISO }: { cards: ReviewCard[]; nextDueISO: string | null }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saving, setSaving] = useState(false);
  const [counts, setCounts] = useState<Record<number, number>>({ 1: 0, 2: 0, 3: 0, 4: 0 });
  const [unlocked, setUnlocked] = useState<{ id: string; title: string; detail: string }[]>([]);

  const card = cards[index];

  async function rate(rating: number) {
    if (saving || !card) return;
    setSaving(true);
    const result = await reviewCardAction({ cardId: card.id, rating });
    setSaving(false);
    if (result.ok) {
      setCounts((value) => ({ ...value, [rating]: value[rating] + 1 }));
      if (result.unlocked && result.unlocked.length > 0) setUnlocked((value) => [...value, ...result.unlocked!]);
      setFlipped(false);
      setIndex((value) => value + 1);
    }
  }

  if (!card) {
    const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
    return (
      <div className="card animate-pop mx-auto max-w-xl p-6 text-center md:p-9">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success">
          <Check size={26} />
        </span>
        <h2 className="mt-4 text-xl font-bold">Review finished</h2>
        <p className="mt-1 text-sm text-muted">
          {total} card{total === 1 ? "" : "s"} reviewed. {counts[1] > 0 ? `${counts[1]} will come back soon.` : "Every card is scheduled."}
        </p>
        <div className="mt-4 grid grid-cols-4 gap-2 text-sm">
          {[1, 2, 3, 4].map((rating) => (
            <div key={rating} className="rounded-xl bg-surface-2 px-2 py-3">
              <p className="text-lg font-bold">{counts[rating]}</p>
              <p className="text-[11px] text-muted">{["Again", "Hard", "Good", "Easy"][rating - 1]}</p>
            </div>
          ))}
        </div>
        {unlocked.length > 0 ? (
          <div className="mt-4 space-y-2 text-left">
            {unlocked.map((item) => (
              <div key={item.id} className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm">
                <Sparkles size={15} className="text-accent" /> New badge: <span className="font-semibold">{item.title}</span>
              </div>
            ))}
          </div>
        ) : null}
        <p className="mt-4 text-xs text-muted">
          {nextDueISO
            ? `Next card due ${new Date(nextDueISO).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}.`
            : "No cards are scheduled yet."}
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/home" className="btn btn-primary">
            Home
          </Link>
          <Link href="/practice" className="btn btn-secondary">
            Practise questions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-xs text-muted">
        <span className="badge">{card.projectTitle}</span>
        <span>
          {index + 1} / {cards.length}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(index / cards.length) * 100}%` }} />
      </div>

      <div className="card animate-fade-up p-6 md:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Card {index + 1}</p>
        <p className="mt-3 whitespace-pre-line text-lg font-semibold leading-snug">{card.front}</p>

        {flipped ? (
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-success">Answer</p>
            <p className="mt-2 whitespace-pre-line text-[0.975rem] leading-relaxed">{card.back}</p>
            {card.source ? <p className="mt-3 text-xs text-muted">Source: {card.source}</p> : null}
          </div>
        ) : (
          <button type="button" className="btn btn-secondary mt-6" onClick={() => setFlipped(true)}>
            <Eye size={16} /> Show answer
          </button>
        )}
      </div>

      {flipped ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {card.ratings.map((rating) => (
            <button
              key={rating.rating}
              type="button"
              disabled={saving}
              onClick={() => rate(rating.rating)}
              className={`flex flex-col items-center gap-0.5 rounded-xl border bg-surface px-2 py-3 text-sm font-semibold transition-colors disabled:opacity-60 ${TONE[rating.rating]}`}
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              {rating.label}
              <span className="text-[11px] font-medium text-muted">{intervalLabel(rating.days)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-center text-xs text-muted">Think of the answer before you turn the card.</p>
      )}

      <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
        <Repeat2 size={12} /> The four buttons set the next review date with spaced repetition (FSRS).
      </p>

      <div className="text-center">
        <Link href="/home" className="text-xs text-muted hover:text-ink">
          Stop for now <ArrowRight size={11} className="inline" />
        </Link>
      </div>
    </div>
  );
}
