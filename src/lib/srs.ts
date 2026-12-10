// FSRS-5 scheduler. Formulas follow the public FSRS-5 weight model.
// Ratings: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.

const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];

const DECAY = -0.5;
const FACTOR = 19 / 81;
const MAX_INTERVAL = 365 * 3;

export type ReviewRating = 1 | 2 | 3 | 4;

export type CardState = {
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: string;
  due: Date;
  lastReview: Date | null;
};

export function retrievability(stability: number, elapsedDays: number) {
  if (stability <= 0) return 0;
  return Math.pow(1 + FACTOR * (Math.max(0, elapsedDays) / stability), DECAY);
}

function initDifficulty(rating: ReviewRating) {
  const d = W[4] - Math.exp(W[5] * (rating - 1)) + 1;
  return Math.min(10, Math.max(1, d));
}

function clampDifficulty(d: number) {
  return Math.min(10, Math.max(1, d));
}

function nextDifficulty(d: number, rating: ReviewRating) {
  const delta = -W[6] * (rating - 3);
  const next = d + delta;
  const meanReversion = W[7] * initDifficulty(4) + (1 - W[7]) * next;
  return clampDifficulty(meanReversion);
}

function intervalDays(stability: number) {
  const interval = Math.round(stability);
  return Math.min(MAX_INTERVAL, Math.max(1, interval));
}

export function schedule(card: CardState, rating: ReviewRating, now = new Date()) {
  const dayMs = 86_400_000;

  if (card.state === "new" || !card.lastReview) {
    const stability = Math.max(0.1, W[rating - 1]);
    const difficulty = initDifficulty(rating);
    return {
      stability,
      difficulty,
      reps: 1,
      lapses: rating === 1 ? 1 : 0,
      state: "learning",
      lastReview: now,
      due: new Date(now.getTime() + intervalDays(stability) * dayMs),
      intervalDays: intervalDays(stability),
    };
  }

  const elapsed = Math.max(0, (now.getTime() - card.lastReview.getTime()) / dayMs);
  const r = retrievability(card.stability, elapsed);
  let stability: number;

  if (rating === 1) {
    stability = Math.max(
      0.1,
      W[11] * Math.pow(card.difficulty, -W[12]) * (Math.pow(card.stability + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)),
    );
  } else {
    const hardPenalty = rating === 2 ? W[15] : 1;
    const easyBonus = rating === 4 ? W[16] : 1;
    stability =
      card.stability *
      (1 +
        Math.exp(W[8]) *
          (11 - card.difficulty) *
          Math.pow(card.stability, -W[9]) *
          (Math.exp(W[10] * (1 - r)) - 1) *
          hardPenalty *
          easyBonus);
  }

  stability = Math.min(36500, Math.max(0.1, stability));
  const difficulty = nextDifficulty(card.difficulty, rating);
  const interval = intervalDays(stability);

  return {
    stability,
    difficulty,
    reps: card.reps + 1,
    lapses: card.lapses + (rating === 1 ? 1 : 0),
    state: rating === 1 ? "relearning" : "review",
    lastReview: now,
    due: new Date(now.getTime() + interval * dayMs),
    intervalDays: interval,
  };
}

export function cardRatings(card: CardState) {
  return ([1, 2, 3, 4] as ReviewRating[]).map((rating) => ({
    rating,
    label: (["Again", "Hard", "Good", "Easy"] as const)[rating - 1],
    days: schedule(card, rating).intervalDays,
  }));
}
