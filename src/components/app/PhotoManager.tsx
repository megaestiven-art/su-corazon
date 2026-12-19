"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressToBlob, randomName } from "@/lib/images";

type Photo = { id: string; path: string; is_main: boolean; status: "pending" | "approved" | "rejected"; position: number };

export function PhotoManager({ me, max = 9, onChange, initialBlob }: { me: string; max?: number; onChange?: (n: number) => void; initialBlob?: Blob | null }) {
  const supabase = useMemo(() => createClient(), []);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase.from("profile_photos").select("id, path, is_main, status, position").eq("user_id", me).order("is_main", { ascending: false }).order("position");
    const list = (data ?? []) as Photo[];
    setPhotos(list);
    onChange?.(list.length);
    if (list.length) {
      const { data: s } = await supabase.storage.from("profile-photos").createSignedUrls(list.map((p) => p.path), 3600);
      setUrls(Object.fromEntries((s ?? []).map((x) => [x.path, x.signedUrl])));
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  async function upload(file: Blob) {
    setBusy(true); setError(null);
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error("La imagen es demasiado grande");
      const blob = await compressToBlob(file, 1600, 0.86); // recomprime y elimina EXIF/GPS
      const path = `${me}/${randomName("jpg")}`;
      const up = await supabase.storage.from("profile-photos").upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw new Error("No se pudo subir la foto");
      const ins = await supabase.from("profile_photos").insert({ user_id: me, path });
      if (ins.error) { await supabase.storage.from("profile-photos").remove([path]); throw new Error(ins.error.message.includes("máximo") ? "Has alcanzado el máximo de fotos" : "No se pudo guardar la foto"); }
      await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (initialBlob) upload(initialBlob); }, [initialBlob]);

  async function setMain(id: string) {
    setBusy(true);
    const { error } = await supabase.rpc("set_main_photo", { photo: id });
    if (error) setError("No se pudo cambiar la foto principal");
    await load(); setBusy(false);
  }
  async function remove(p: Photo) {
    if (!confirm("¿Eliminar esta foto?")) return;
    setBusy(true);
    await supabase.from("profile_photos").delete().eq("id", p.id);
    await supabase.storage.from("profile-photos").remove([p.path]);
    // si era la principal, la siguiente pasa a serlo
    const rest = photos.filter((x) => x.id !== p.id);
    if (p.is_main && rest[0]) await supabase.rpc("set_main_photo", { photo: rest[0].id });
    await load(); setBusy(false);
  }

  return (
    <div>
      {error && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>}
      <div className="grid grid-cols-3 gap-3">
        {photos.map((p) => (
          <figure key={p.id} className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-rose-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {urls[p.path] && <img src={urls[p.path]} alt="" className="h-full w-full object-cover" />}
            {p.is_main && <span className="absolute left-2 top-2 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">PRINCIPAL</span>}
            {p.status !== "approved" && <span className="absolute inset-x-2 bottom-12 rounded-lg bg-ink/75 px-2 py-1 text-center text-[10px] text-white">{p.status === "pending" ? "En revisión" : "Rechazada por moderación"}</span>}
            <div className="absolute inset-x-0 bottom-0 flex gap-1 bg-gradient-to-t from-black/60 p-2">
              {!p.is_main && p.status === "approved" && <button type="button" disabled={busy} onClick={() => setMain(p.id)} className="flex-1 rounded-lg bg-white/90 py-1 text-[11px] font-semibold">Principal</button>}
              <button type="button" disabled={busy} onClick={() => remove(p)} className="flex-1 rounded-lg bg-white/90 py-1 text-[11px] font-semibold text-rose-700">Eliminar</button>
            </div>
          </figure>
        ))}
        {photos.length < max && (
          <label className={`flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-rose-200 bg-white text-center text-xs text-ink/50 hover:border-rose-400 ${busy ? "pointer-events-none opacity-60" : ""}`}>
            {busy ? <span className="h-6 w-6 animate-spin rounded-full border-2 border-rose-200 border-t-rose-500" /> : <span className="text-3xl leading-none text-rose-400">+</span>}
            <span>{busy ? "Subiendo…" : "Añadir foto"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" data-testid="photo-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />
          </label>
        )}
      </div>
      <p className="mt-2 text-xs text-ink/50">Hasta {max} fotos. Al subirlas eliminamos los datos de ubicación (EXIF). Todas las fotos pueden ser revisadas por moderación.</p>
    </div>
  );
}
