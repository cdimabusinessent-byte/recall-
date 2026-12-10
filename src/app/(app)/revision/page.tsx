import Link from "next/link";
import { ArrowLeft, Repeat2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cardRatings } from "@/lib/srs";
import { RevisionClient, type ReviewCard } from "@/components/revision-client";

export const metadata = { title: "Revision — Recall" };
export const dynamic = "force-dynamic";

export default async function RevisionPage() {
  const user = await requireUser();
  const now = new Date();

  const [cards, nextDue, totalCards, reviewedToday] = await Promise.all([
    db.card.findMany({
      where: { project: { userId: user.id }, due: { lte: now } },
      orderBy: { due: "asc" },
      take: 80,
      include: { project: { select: { id: true, title: true } } },
    }),
    db.card.findFirst({
      where: { project: { userId: user.id }, due: { gt: now } },
      orderBy: { due: "asc" },
      select: { due: true },
    }),
    db.card.count({ where: { project: { userId: user.id } } }),
    db.activity.count({
      where: { userId: user.id, kind: "review", createdAt: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) } },
    }),
  ]);

  const payload: ReviewCard[] = cards.map((card) => ({
    id: card.id,
    front: card.front,
    back: card.back,
    source: card.source,
    projectId: card.project.id,
    projectTitle: card.project.title,
    state: card.state,
    ratings: cardRatings({
      stability: card.stability,
      difficulty: card.difficulty,
      reps: card.reps,
      lapses: card.lapses,
      state: card.state,
      due: card.due,
      lastReview: card.lastReview,
    }).map((rating) => ({ rating: rating.rating, label: rating.label, days: rating.days })),
  }));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Daily revision</h1>
          <p className="mt-1 text-sm text-muted">
            Cards come back just before you would forget them. Rate each one honestly.
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="badge">
            <Repeat2 size={12} /> {cards.length} due
          </span>
          <span className="badge">{reviewedToday} done today</span>
        </div>
      </header>

      {cards.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-success-soft text-success">
            <Repeat2 size={22} />
          </span>
          <h2 className="mt-4 text-lg font-bold">Nothing due right now</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            {totalCards === 0
              ? "Finish a lesson to create your first cards. Then come back here."
              : nextDue
                ? `Your next card is due ${nextDue.due.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}.`
                : "All cards are scheduled. New ones appear when you finish lessons."}
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Link href="/practice" className="btn btn-primary">
              Practise questions
            </Link>
            <Link href="/projects" className="btn btn-secondary">
              <ArrowLeft size={16} /> Back to projects
            </Link>
          </div>
        </div>
      ) : (
        <RevisionClient cards={payload} nextDueISO={nextDue?.due.toISOString() ?? null} />
      )}
    </div>
  );
}
