import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";

export default async function Page() {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const db = createAdminClient();
  const { data } = await db.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(200);
  const ids = [...new Set((data ?? []).map((l) => l.admin_id).filter(Boolean))] as string[];
  const { data: admins } = ids.length ? await db.from("profiles").select("id, display_name").in("id", ids) : { data: [] };
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Registro de acciones administrativas</h1>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm"><thead className="text-left text-xs text-ink/50"><tr>{["Fecha", "Administrador", "Acción", "Usuario afectado", "Detalles"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-rose-50">{(data ?? []).map((l) => (
            <tr key={l.id}><td className="whitespace-nowrap px-4 py-2 text-xs">{new Date(l.created_at).toLocaleString("es-ES")}</td><td className="px-4 py-2">{admins?.find((a) => a.id === l.admin_id)?.display_name ?? "—"}</td><td className="px-4 py-2 font-mono text-xs">{l.action}</td><td className="px-4 py-2">{l.target_user_id ? <Link href={`/admin/usuarios/${l.target_user_id}`} className="text-rose-700">ver</Link> : "—"}</td><td className="max-w-xs truncate px-4 py-2 text-xs text-ink/60">{JSON.stringify(l.details)}</td></tr>
          ))}</tbody></table>
        {!data?.length && <p className="p-6 text-center text-sm text-ink/50">Sin acciones registradas.</p>}
      </div>
    </div>
  );
}
