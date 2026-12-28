import "server-only";
import Stripe from "stripe";

export function stripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key, { apiVersion: "2024-06-20" as Stripe.LatestApiVersion });
}

export const PLANS = {
  free: { name: "Free", priceId: null },
  monthly: { name: "Monthly", priceId: process.env.STRIPE_PRICE_MONTHLY || null },
  yearly: { name: "Yearly", priceId: process.env.STRIPE_PRICE_YEARLY || null },
} as const;

export type PlanId = keyof typeof PLANS;