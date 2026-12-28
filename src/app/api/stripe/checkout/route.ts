import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { stripeClient, PLANS } from "@/lib/stripe";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const stripe = stripeClient();
  if (!stripe) return NextResponse.json({ error: "Stripe is not configured." }, { status: 503 });

  const body = await request.json().catch(() => ({}));
  const plan = body.plan === "yearly" ? "yearly" : "monthly";
  const priceId = plan === "yearly" ? PLANS.yearly.priceId : PLANS.monthly.priceId;
  if (!priceId) return NextResponse.json({ error: "Price not configured." }, { status: 503 });

  const origin = request.headers.get("origin") || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${origin}/settings?upgraded=1`,
    cancel_url: `${origin}/settings`,
    customer_email: user.email,
    metadata: { userId: user.id, plan },
  });

  return NextResponse.json({ url: session.url });
}