import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { formatPrice } from "@/config/site";
import { stripeConfigured } from "@/lib/stripe";

export default async function Page() {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const db = createAdminClient();
  const [{ data: subs }, { data: pays }] = await Promise.all([
    db.from("subscriptions").select("user_id, plan, status, current_period_end, cancel_at_period_end, stripe_subscription_id, profiles(display_name)").order("updated_at", { ascending: false }).limit(100),
    db.from("payments").select("user_id, amount_cents, currency, status, created_at, stripe_invoice_id").order("created_at", { ascending: false }).limit(50),
  ]);
  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl">Suscripciones y pagos</h1>
      <p className="text-sm text-ink/60">Datos sincronizados desde Stripe por el webhook. Los reembolsos y cancelaciones manuales se hacen desde el panel de Stripe y llegan aquí automáticamente. {!stripeConfigured() && <b className="text-amber-700">Stripe no está configurado en este servidor.</b>}</p>
      <section className="card overflow-x-auto">
        <table className="w-full text-sm"><thead className="text-left text-xs text-ink/50"><tr>{["Usuario", "Plan", "Estado", "Fin de periodo", "ID Stripe"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-rose-50">{(subs ?? []).map((s) => (
            <tr key={s.stripe_subscription_id}><td className="px-4 py-2"><Link href={`/admin/usuarios/${s.user_id}`} className="text-rose-700">{(s.profiles as unknown as { display_name: string })?.display_name}</Link></td><td className="px-4 py-2 uppercase">{s.plan}</td><td className="px-4 py-2">{s.status}{s.cancel_at_period_end && " (cancela)"}</td><td className="px-4 py-2">{s.current_period_end ? new Date(s.current_period_end).toLocaleDateString("es-ES") : "—"}</td><td className="px-4 py-2 font-mono text-xs">{s.stripe_subscription_id}</td></tr>
          ))}</tbody></table>
        {!subs?.length && <p className="p-6 text-center text-sm text-ink/50">Todavía no hay suscripciones.</p>}
      </section>
      <section className="card overflow-x-auto">
        <h2 className="px-4 pt-4 font-semibold">Últimos pagos</h2>
        <table className="w-full text-sm"><tbody className="divide-y divide-rose-50">{(pays ?? []).map((p) => (
          <tr key={p.stripe_invoice_id}><td className="px-4 py-2">{new Date(p.created_at).toLocaleString("es-ES")}</td><td className="px-4 py-2">{formatPrice(p.amount_cents, p.currency)}</td><td className="px-4 py-2">{p.status}</td><td className="px-4 py-2 font-mono text-xs">{p.stripe_invoice_id}</td></tr>
        ))}</tbody></table>
        {!pays?.length && <p className="p-6 text-center text-sm text-ink/50">Sin pagos registrados.</p>}
      </section>
    </div>
  );
}
