import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

// Única vía por la que un plan de pago se activa: eventos firmados por Stripe.
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Webhook no configurado" }, { status: 503 });
  const sig = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, sig ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Firma no válida" }, { status: 400 });
  }

  const db = createAdminClient();

  async function userForCustomer(customer: string | null | undefined, fallback?: string | null) {
    if (fallback) return fallback;
    if (!customer) return null;
    const { data } = await db.from("stripe_customers").select("user_id").eq("stripe_customer_id", customer).maybeSingle();
    return data?.user_id ?? null;
  }

  async function upsertSubscription(sub: Stripe.Subscription) {
    const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    const userId = await userForCustomer(customer, sub.metadata?.user_id);
    if (!userId) return;
    const item = sub.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_end?: number }) | undefined;
    // El plan sale del precio cobrado: al cambiar de plan en el portal, los metadatos conservan el antiguo.
    const price = item?.price?.id;
    const plan = price && price === process.env.STRIPE_PRICE_VIP ? "vip"
      : price && price === process.env.STRIPE_PRICE_PREMIUM ? "premium"
      : sub.metadata?.plan === "vip" ? "vip" : "premium";
    const periodEnd = item?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;
    await db.from("subscriptions").upsert({
      user_id: userId, stripe_customer_id: customer, stripe_subscription_id: sub.id, plan, status: sub.status,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: sub.cancel_at_period_end, updated_at: new Date().toISOString(),
    }, { onConflict: "stripe_subscription_id" });
    return { userId, plan };
  }

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const r = await upsertSubscription(sub);
      if (r && event.type === "customer.subscription.created" && (sub.status === "active" || sub.status === "trialing")) {
        await db.from("notifications").insert({ user_id: r.userId, type: "subscription", data: { text: `¡Bienvenida/o a ${r.plan.toUpperCase()}! Tu plan ya está activo.` } });
      }
      if (r && event.type === "customer.subscription.deleted") {
        await db.from("notifications").insert({ user_id: r.userId, type: "subscription", data: { text: "Tu suscripción ha finalizado. Sigues teniendo tu cuenta gratuita." } });
      }
      break;
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      const customer = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
      const userId = await userForCustomer(customer);
      await db.from("payments").upsert({
        user_id: userId, stripe_invoice_id: inv.id, amount_cents: event.type === "invoice.paid" ? inv.amount_paid : inv.amount_due,
        currency: inv.currency, status: event.type === "invoice.paid" ? "paid" : "failed",
      }, { onConflict: "stripe_invoice_id" });
      if (userId && event.type === "invoice.paid" && inv.billing_reason === "subscription_cycle") {
        await db.from("notifications").insert({ user_id: userId, type: "subscription", data: { text: "Tu suscripción se ha renovado correctamente." } });
      }
      if (userId && event.type === "invoice.payment_failed") {
        await db.from("notifications").insert({ user_id: userId, type: "subscription", data: { text: "No hemos podido cobrar tu suscripción. Revisa tu método de pago." } });
      }
      break;
    }
    case "invoice.upcoming": {
      const inv = event.data.object as Stripe.Invoice;
      const userId = await userForCustomer(typeof inv.customer === "string" ? inv.customer : inv.customer?.id);
      if (userId) await db.from("notifications").insert({ user_id: userId, type: "subscription", data: { text: "Tu suscripción se renovará en los próximos días." } });
      break;
    }
  }
  return NextResponse.json({ received: true });
}
