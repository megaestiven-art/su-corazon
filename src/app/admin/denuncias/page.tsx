import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { reportReasons } from "@/config/site";
import { resolveReport } from "../actions";

export default async function Page({ searchParams }: { searchParams: Promise<{ estado?: string; ver?: string }> }) {
  const { estado = "abiertas", ver } = await searchParams;
  const { user } = await requireAdmin();
  const db = createAdminClient();
  const statuses = estado === "abiertas" ? ["open", "reviewing"] : ["resolved", "dismissed"];
  const { data } = await db.from("reports").select("*").in("status", statuses).order("created_at", { ascending: false }).limit(100);
  const reports = data ?? [];
  const ids = [...new Set(reports.flatMap((r) => [r.reporter_id, r.target_user_id]))];
  const { data: ps } = ids.length ? await db.from("profiles").select("id, display_name, is_suspended").in("id", ids) : { data: [] };
  const name = (id: string) => ps?.find((p) => p.id === id)?.display_name ?? "—";
  // Lectura de la conversación denunciada: solo bajo demanda y queda registrada.
  let convo: { sender_id: string; body: string | null; image_path: string | null; created_at: string }[] = [];
  const viewing = reports.find((r) => r.id === ver && r.conversation_id);
  if (viewing) {
    const { data: m } = await db.from("messages").select("sender_id, body, image_path, created_at").eq("conversation_id", viewing.conversation_id!).order("created_at", { ascending: false }).limit(40);
    convo = (m ?? []).reverse();
    await db.from("admin_audit_log").insert({ admin_id: user.id, action: "view_reported_conversation", target_user_id: viewing.target_user_id, details: { report_id: viewing.id } });
  }
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Denuncias</h1>
      <nav className="flex gap-2">{[["abiertas", "Abiertas"], ["cerradas", "Cerradas"]].map(([k, l]) => <Link key={k} href={`?estado=${k}`} className={`rounded-full px-4 py-1.5 text-sm ${estado === k ? "bg-ink text-white" : "bg-white"}`}>{l}</Link>)}</nav>
      {!reports.length && <p className="card p-6 text-center text-sm text-ink/50">No hay denuncias {estado}.</p>}
      {reports.map((r) => (
        <article key={r.id} className="card space-y-3 p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="chip">{reportReasons[r.reason as keyof typeof reportReasons]}</span>
            <span><b>{name(r.reporter_id)}</b> denuncia a <Link className="font-semibold text-rose-700 underline" href={`/admin/usuarios/${r.target_user_id}`}>{name(r.target_user_id)}</Link></span>
            <span className="ml-auto text-xs text-ink/50">{new Date(r.created_at).toLocaleString("es-ES")} · {r.status}</span>
          </div>
          {r.details && <p className="rounded-xl bg-rose-50/60 p-3 text-sm">{r.details}</p>}
          {r.conversation_id && (ver === r.id ? (
            <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-rose-100 p-3 text-sm">
              <p className="text-xs text-amber-700">Acceso registrado en el historial administrativo.</p>
              {convo.map((m, i) => <p key={i}><b>{name(m.sender_id)}:</b> {m.body ?? "[imagen]"} <span className="text-[10px] text-ink/40">{new Date(m.created_at).toLocaleString("es-ES")}</span></p>)}
            </div>
          ) : <Link href={`?estado=${estado}&ver=${r.id}`} className="text-sm text-rose-600 underline">Ver la conversación denunciada (queda registrado)</Link>)}
          {r.resolution_note && <p className="text-xs text-ink/60">Nota: {r.resolution_note}</p>}
          {estado === "abiertas" && (
            <form action={resolveReport} className="flex flex-wrap items-center gap-2 border-t border-rose-50 pt-3">
              <input type="hidden" name="id" value={r.id} />
              <input name="note" className="input max-w-xs !py-2" placeholder="Nota interna" />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="suspend" className="accent-rose-600" />Suspender al denunciado</label>
              <select name="status" aria-label="Decisión" className="input !w-auto !py-2 text-sm" defaultValue="resolved">
                <option value="resolved">Resolver</option><option value="dismissed">Descartar</option>{r.status === "open" && <option value="reviewing">Marcar en revisión</option>}
              </select>
              <button className="btn btn-dark !py-2 text-sm">Aplicar</button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}
