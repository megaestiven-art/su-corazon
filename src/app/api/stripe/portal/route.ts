import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { publicOrigin } from "@/lib/site-url";

// Portal de cliente de Stripe: cambiar de plan, método de pago, facturas y cancelar.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  if (!stripeConfigured()) return NextResponse.json({ error: "Pagos no configurados" }, { status: 503 });
  const { data: cust } = await createAdminClient().from("stripe_customers").select("stripe_customer_id").eq("user_id", u.user.id).maybeSingle();
  if (!cust) return NextResponse.json({ error: "No tienes ninguna suscripción" }, { status: 404 });
  const session = await getStripe().billingPortal.sessions.create({ customer: cust.stripe_customer_id, return_url: `${publicOrigin(req.nextUrl.origin)}/ajustes#suscripcion` });
  return NextResponse.json({ url: session.url });
}
