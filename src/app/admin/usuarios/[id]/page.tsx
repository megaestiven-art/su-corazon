import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { ageFrom, reportReasons } from "@/config/site";
import { deleteUser, setPhotoVerified, suspendUser, unsuspendUser } from "../../actions";
import type { Profile } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const { id } = await params;
  const db = createAdminClient();
  const { data: p } = await db.from("profiles").select("*").eq("id", id).maybeSingle<Profile>();
  if (!p) notFound();
  const [{ data: au }, { data: photos }, { data: reports }, { data: subs }, { data: logs }] = await Promise.all([
    db.auth.admin.getUserById(id),
    db.from("profile_photos").select("id, path, status, is_main").eq("user_id", id).order("position"),
    db.from("reports").select("id, reason, details, status, created_at").eq("target_user_id", id).order("created_at", { ascending: false }),
    db.from("subscriptions").select("plan, status, current_period_end").eq("user_id", id),
    db.from("admin_audit_log").select("action, details, created_at").eq("target_user_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  const urls = await signPaths(db, (photos ?? []).map((x) => x.path));
  const u = au.user;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">{p.display_name}, {ageFrom(p.birthdate)}</h1>
        {p.is_suspended && <span className="chip !bg-rose-600 !text-white">Suspendido</span>}
        {p.is_demo && <span className="demo-badge">Demo</span>}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card space-y-1.5 p-5 text-sm">
          <p><b>Correo:</b> {u?.email} {u?.email_confirmed_at ? "✓" : "(sin confirmar)"}</p>
          <p><b>Teléfono verificado:</b> {p.phone_verified ? "Sí" : "No"} · <b>Fotos verificadas:</b> {p.photo_verified ? "Sí" : "No"}</p>
          <p><b>Ciudad:</b> {p.city} · <b>Alta:</b> {new Date(p.created_at).toLocaleString("es-ES")}</p>
          <p><b>Último acceso:</b> {u?.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString("es-ES") : "—"}</p>
          <p><b>Suscripciones:</b> {(subs ?? []).map((s) => `${s.plan} (${s.status})`).join(", ") || "ninguna"}</p>
          <p className="whitespace-pre-wrap pt-2 text-ink/70"><b>Bio:</b> {p.bio || "—"}</p>
          {p.suspended_reason && <p className="text-rose-600"><b>Motivo suspensión:</b> {p.suspended_reason}</p>}
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Acciones</h2>
          {p.is_suspended ? (
            <form action={unsuspendUser}><input type="hidden" name="id" value={id} /><button className="btn btn-ghost">Reactivar cuenta</button></form>
          ) : (
            <form action={suspendUser} className="flex gap-2"><input type="hidden" name="id" value={id} /><input name="reason" className="input" placeholder="Motivo de la suspensión" /><button className="btn bg-rose-600 text-white">Suspender</button></form>
          )}
          <form action={setPhotoVerified}><input type="hidden" name="id" value={id} /><input type="hidden" name="value" value={String(!p.photo_verified)} /><button className="btn btn-ghost">{p.photo_verified ? "Quitar verificación de fotos" : "Marcar fotos como verificadas"}</button></form>
          <form action={deleteUser} className="flex gap-2 border-t border-rose-50 pt-4"><input type="hidden" name="id" value={id} /><input name="confirm" className="input" placeholder="Escribe BORRAR" /><button className="btn border border-rose-300 text-rose-700">Eliminar cuenta</button></form>
        </section>
      </div>
      <section className="card p-5">
        <h2 className="font-semibold">Fotos</h2>
        <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">{(photos ?? []).map((ph) => (
          // eslint-disable-next-line @next/next/no-img-element
          <figure key={ph.id} className="relative"><img src={urls[ph.path]} alt="" className="aspect-[4/5] w-full rounded-xl object-cover" /><figcaption className="mt-1 text-center text-[11px] text-ink/60">{ph.status}{ph.is_main && " · principal"}</figcaption></figure>
        ))}</div>
      </section>
      <section className="card p-5">
        <h2 className="font-semibold">Denuncias recibidas ({reports?.length ?? 0})</h2>
        <ul className="mt-2 divide-y divide-rose-50 text-sm">{(reports ?? []).map((r) => <li key={r.id} className="py-2"><b>{reportReasons[r.reason as keyof typeof reportReasons]}</b> · {r.status} · {new Date(r.created_at).toLocaleDateString("es-ES")}{r.details && <p className="text-ink/60">{r.details}</p>}</li>)}</ul>
      </section>
      <section className="card p-5">
        <h2 className="font-semibold">Historial administrativo</h2>
        <ul className="mt-2 space-y-1 text-xs text-ink/70">{(logs ?? []).map((l, i) => <li key={i}>{new Date(l.created_at).toLocaleString("es-ES")} — {l.action} {Object.keys(l.details ?? {}).length ? JSON.stringify(l.details) : ""}</li>)}</ul>
      </section>
    </div>
  );
}
