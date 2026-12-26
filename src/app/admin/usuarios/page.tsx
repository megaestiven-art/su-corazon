import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { timeAgo } from "@/lib/photos";

type Row = { id: string; email: string; display_name: string; city: string; created_at: string; last_active_at: string; is_suspended: boolean; is_demo: boolean; photo_verified: boolean; plan: string; open_reports: number; likes_last_hour: number; bio_has_contact: boolean; times_blocked: number };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; flagged?: string }> }) {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const { q = "", flagged } = await searchParams;
  const { data } = await createAdminClient().rpc("admin_search_users", { q: q.trim(), only_flagged: flagged === "1", lim: 100 });
  const rows = (data ?? []) as Row[];
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Usuarios</h1>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Nombre, correo o ID" className="input max-w-sm" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="flagged" value="1" defaultChecked={flagged === "1"} className="accent-rose-600" />Solo sospechosos</label>
        <button className="btn btn-dark !py-2">Buscar</button>
      </form>
      <p className="text-xs text-ink/50">«Sospechoso»: denuncias abiertas, más de 60 Me gusta en una hora, datos de contacto/enlaces en la bio o bloqueado por 3 o más personas.</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-ink/50"><tr>{["Usuario", "Ciudad", "Plan", "Alta", "Actividad", "Señales", "Estado"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-rose-50">{rows.map((r) => (
            <tr key={r.id} className="hover:bg-rose-50/40">
              <td className="px-4 py-3"><Link href={`/admin/usuarios/${r.id}`} className="font-semibold text-rose-700 hover:underline">{r.display_name}</Link><br /><span className="text-xs text-ink/50">{r.email}</span></td>
              <td className="px-4 py-3">{r.city}</td>
              <td className="px-4 py-3 uppercase">{r.plan}</td>
              <td className="px-4 py-3 text-xs">{new Date(r.created_at).toLocaleDateString("es-ES")}</td>
              <td className="px-4 py-3 text-xs">{timeAgo(r.last_active_at)}</td>
              <td className="px-4 py-3 text-xs">
                {r.open_reports > 0 && <span className="chip mr-1">{r.open_reports} denuncias</span>}
                {r.times_blocked >= 3 && <span className="chip mr-1">{r.times_blocked} bloqueos</span>}
                {r.likes_last_hour > 60 && <span className="chip mr-1">ritmo alto</span>}
                {r.bio_has_contact && <span className="chip">contacto en bio</span>}
              </td>
              <td className="px-4 py-3 text-xs">{r.is_suspended ? <span className="font-semibold text-rose-600">Suspendido</span> : "Activo"}{r.is_demo && <span className="demo-badge ml-1">Demo</span>}{r.photo_verified && " · ✓ verif."}</td>
            </tr>
          ))}</tbody>
        </table>
        {!rows.length && <p className="p-6 text-center text-sm text-ink/50">Sin resultados.</p>}
      </div>
    </div>
  );
}
