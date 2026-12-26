import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { moderatePhoto } from "../actions";

export default async function Page({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const { ver = "pendientes" } = await searchParams;
  const db = createAdminClient();
  const q = db.from("profile_photos").select("id, path, status, user_id, created_at, profiles(display_name, is_demo)").order("created_at", { ascending: false }).limit(60);
  const { data } = ver === "pendientes" ? await q.eq("status", "pending") : await q.neq("status", "pending");
  const photos = (data ?? []) as unknown as { id: string; path: string; status: string; user_id: string; created_at: string; profiles: { display_name: string; is_demo: boolean } }[];
  const urls = await signPaths(db, photos.map((p) => p.path));
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Moderación de fotos</h1>
      <p className="text-sm text-ink/60">El modo de moderación (antes o después de publicar) se cambia en «Planes y límites».</p>
      <nav className="flex gap-2">{[["pendientes", "Pendientes"], ["recientes", "Recientes publicadas"]].map(([k, l]) => <Link key={k} href={`?ver=${k}`} className={`rounded-full px-4 py-1.5 text-sm ${ver === k ? "bg-ink text-white" : "bg-white"}`}>{l}</Link>)}</nav>
      {!photos.length && <p className="card p-6 text-center text-sm text-ink/50">No hay fotos {ver}.</p>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{photos.map((p) => (
        <figure key={p.id} className="card overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urls[p.path]} alt="" className="aspect-[4/5] w-full object-cover" />
          <figcaption className="space-y-2 p-3 text-xs">
            <Link href={`/admin/usuarios/${p.user_id}`} className="font-semibold text-rose-700">{p.profiles?.display_name}</Link> · {p.status}
            <div className="flex gap-1">
              {p.status !== "approved" && <form action={moderatePhoto} className="flex-1"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="approved" /><button className="w-full rounded-lg bg-emerald-600 py-1.5 font-semibold text-white">Aprobar</button></form>}
              {p.status !== "rejected" && <form action={moderatePhoto} className="flex-1"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="rejected" /><button className="w-full rounded-lg bg-rose-600 py-1.5 font-semibold text-white">Rechazar</button></form>}
            </div>
          </figcaption>
        </figure>
      ))}</div>
    </div>
  );
}
