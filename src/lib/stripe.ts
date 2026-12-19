import "server-only";
import Stripe from "stripe";

export function stripeConfigured() {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY no configurada");
  return new Stripe(key);
}

export type PaidPlan = "premium" | "vip";
export function priceIdFor(plan: PaidPlan) {
  return plan === "vip" ? process.env.STRIPE_PRICE_VIP : process.env.STRIPE_PRICE_PREMIUM;
}
