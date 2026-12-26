import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { formatPrice } from "@/config/site";

type Stats = Record<string, number> & { signups_14d: { day: string; n: number }[] };

export default async function Page() {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const { data } = await createAdminClient().rpc("admin_stats");
  const s = data as Stats;
  const max = Math.max(1, ...s.signups_14d.map((d) => d.n));
  const cards: [string, string | number, string?][] = [
    ["Usuarios", s.users, `+ ${s.demo_users} de demostración`], ["Activos (7 días)", s.active_7d], ["Nuevos registros (7 días)", s.new_7d],
    ["Coincidencias", s.matches], ["Mensajes enviados", s.messages], ["Suscripciones activas", s.active_subscriptions],
    ["Ingresos registrados", formatPrice(s.revenue_cents), "Pagos confirmados por Stripe"],
  ];
  const todo: [string, number, string][] = [["Denuncias abiertas", s.open_reports, "/admin/denuncias"], ["Fotos pendientes", s.pending_photos, "/admin/fotos"], ["Verificaciones pendientes", s.pending_verifications, "/admin/verificaciones"], ["Mensajes de contacto", s.unhandled_contact, "/admin/mensajes"]];
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Resumen</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{cards.map(([k, v, sub]) => (
        <div key={k} className="card p-5"><p className="text-xs text-ink/50">{k}</p><p className="mt-1 text-2xl font-bold">{v}</p>{sub && <p className="text-[11px] text-ink/40">{sub}</p>}</div>
      ))}</div>
      <div className="grid gap-3 md:grid-cols-4">{todo.map(([k, v, href]) => (
        <Link key={k} href={href} className={`card p-5 transition hover:-translate-y-0.5 ${v ? "ring-2 ring-rose-300" : ""}`}><p className="text-xs text-ink/50">{k}</p><p className={`mt-1 text-2xl font-bold ${v ? "text-rose-600" : ""}`}>{v}</p></Link>
      ))}</div>
      <section className="card p-6">
        <h2 className="font-semibold">Registros de los últimos 14 días</h2>
        <div className="mt-4 flex h-40 items-end gap-1.5" role="img" aria-label="Gráfico de registros diarios">
          {s.signups_14d.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] text-ink/50">{d.n || ""}</span>
              <div className="w-full rounded-t-md bg-rose-400" style={{ height: `${(d.n / max) * 110 + 2}px` }} title={`${d.day}: ${d.n}`} />
              <span className="text-[9px] text-ink/40">{d.day.slice(8, 10)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
