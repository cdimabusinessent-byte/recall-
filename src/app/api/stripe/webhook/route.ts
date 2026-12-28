import { NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { stripeClient } from "@/lib/stripe";

export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return NextResponse.json({ error: "Stripe not configured." }, { status: 503 });

  const body = await request.text();
  const sig = request.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, secret);
  } catch (err) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const plan = session.metadata?.plan || "monthly";
      if (userId) {
        await db.subscription.upsert({
          where: { userId },
          update: {
            plan,
            status: "active",
            stripeCustomerId: session.customer as string,
            stripeSubscriptionId: session.subscription as string,
          },
          create: {
            userId,
            plan,
            status: "active",
            stripeCustomerId: session.customer as string,
            stripeSubscriptionId: session.subscription as string,
          },
        });
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const record = await db.subscription.findFirst({ where: { stripeSubscriptionId: sub.id } });
      if (record) {
        await db.subscription.update({
          where: { id: record.id },
          data: {
            status: sub.status,
            currentPeriodEnd: (sub as { current_period_end?: number }).current_period_end ? new Date(((sub as { current_period_end?: number }).current_period_end as number) * 1000) : null,
            plan: sub.status === "active" ? record.plan : "free",
          },
        });
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}