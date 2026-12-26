import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { reviewVerification } from "../actions";

export default async function Page() {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const db = createAdminClient();
  const { data } = await db.from("verification_requests").select("id, user_id, selfie_path, gesture, created_at, profiles(display_name, main_photo_path)").eq("status", "pending").order("created_at");
  const reqs = (data ?? []) as unknown as { id: string; user_id: string; selfie_path: string; gesture: string; created_at: string; profiles: { display_name: string; main_photo_path: string | null } }[];
  const selfies = await signPaths(db, reqs.map((r) => r.selfie_path), "verification");
  const mains = await signPaths(db, reqs.map((r) => r.profiles.main_photo_path));
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Verificación de fotos</h1>
      <p className="text-sm text-ink/60">Comprueba que la persona del selfie es la misma de las fotos del perfil y que hace el gesto pedido. El selfie se borra tras la revisión.</p>
      {!reqs.length && <p className="card p-6 text-center text-sm text-ink/50">No hay solicitudes pendientes.</p>}
      {reqs.map((r) => (
        <article key={r.id} className="card p-5">
          <p className="text-sm"><b>{r.profiles.display_name}</b> · gesto pedido: <i>{r.gesture}</i></p>
          <div className="mt-3 grid max-w-lg grid-cols-2 gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <figure><img src={selfies[r.selfie_path]} alt="Selfie" className="aspect-[3/4] w-full rounded-xl object-cover" /><figcaption className="mt-1 text-center text-xs">Selfie</figcaption></figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <figure>{r.profiles.main_photo_path && <img src={mains[r.profiles.main_photo_path]} alt="Foto principal" className="aspect-[3/4] w-full rounded-xl object-cover" />}<figcaption className="mt-1 text-center text-xs">Foto principal</figcaption></figure>
          </div>
          <div className="mt-3 flex gap-2">
            <form action={reviewVerification}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="decision" value="approve" /><button className="btn bg-emerald-600 !py-2 text-white">Aprobar</button></form>
            <form action={reviewVerification}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="decision" value="reject" /><button className="btn btn-ghost !py-2">Rechazar</button></form>
          </div>
        </article>
      ))}
    </div>
  );
}
