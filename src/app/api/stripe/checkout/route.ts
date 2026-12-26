import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, priceIdFor, stripeConfigured, type PaidPlan } from "@/lib/stripe";
import { getSettings } from "@/lib/settings";
import { plans } from "@/config/site";
import { publicOrigin } from "@/lib/site-url";

// Crea una sesión de Stripe Checkout. NO activa nada: el plan solo cambia cuando
// Stripe confirma el pago al webhook (/api/stripe/webhook), verificado con firma.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { plan } = (await req.json().catch(() => ({}))) as { plan?: PaidPlan };
  if (plan !== "premium" && plan !== "vip") return NextResponse.json({ error: "Plan no válido" }, { status: 400 });
  if (!stripeConfigured()) return NextResponse.json({ error: "Los pagos aún no están configurados en este servidor (falta STRIPE_SECRET_KEY)." }, { status: 503 });

  const stripe = getStripe();
  const admin = createAdminClient();
  const origin = publicOrigin(req.nextUrl.origin);

  // cliente de Stripe asociado al usuario (se crea una vez)
  let { data: cust } = await admin.from("stripe_customers").select("stripe_customer_id").eq("user_id", u.user.id).maybeSingle();
  if (!cust) {
    const c = await stripe.customers.create({ email: u.user.email, metadata: { user_id: u.user.id } });
    await admin.from("stripe_customers").insert({ user_id: u.user.id, stripe_customer_id: c.id });
    cust = { stripe_customer_id: c.id };
  }

  // evita duplicar suscripciones activas: para cambiar de plan se usa el portal
  const { data: active } = await admin.from("subscriptions").select("id").eq("user_id", u.user.id).in("status", ["active", "trialing", "past_due"]).limit(1);
  if (active?.length) return NextResponse.json({ error: "Ya tienes una suscripción. Gestiónala desde Ajustes." }, { status: 409 });

  const priceId = priceIdFor(plan);
  const { prices } = await getSettings(admin);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: cust.stripe_customer_id,
    client_reference_id: u.user.id,
    line_items: [priceId ? { price: priceId, quantity: 1 } : {
      quantity: 1,
      price_data: { currency: prices[plan].currency, unit_amount: prices[plan].amount, recurring: { interval: "month" }, product_data: { name: `Su Corazón ${plans[plan].name}` } },
    }],
    subscription_data: { metadata: { user_id: u.user.id, plan } },
    metadata: { user_id: u.user.id, plan },
    allow_promotion_codes: true,
    success_url: `${origin}/suscripcion?estado=procesando`,
    cancel_url: `${origin}/suscripcion?estado=cancelado`,
  });
  return NextResponse.json({ url: session.url });
}
