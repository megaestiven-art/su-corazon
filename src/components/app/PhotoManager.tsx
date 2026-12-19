"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressToBlob, randomName } from "@/lib/images";

type Photo = {
  id: string; path: string; is_main: boolean; status: "pending" | "approved" | "rejected"; position: number;
  no_filter: boolean; is_favorite: boolean; is_cover: boolean;
};
type Filter = "all" | "no_filter" | "favorite";

/**
 * Galería del perfil (hasta 30 fotos).
 * - Las rositas por fotos las calcula el servidor (RPC claim_photo_rewards): +5 por foto nueva por encima
 *   del máximo ya premiado y +20 al llegar a 10 y a 20. Borrar y volver a subir no da más.
 * - «Sin filtro» se guarda en la propia fila; «favorita» y «portada» (una de cada) van por RPC set_photo_flag.
 */
export function PhotoManager({ me, max = 30, onChange, initialBlob, onCover }: {
  me: string; max?: number; onChange?: (n: number) => void; initialBlob?: Blob | null; onCover?: (url: string | null) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [rewarded, setRewarded] = useState(0);

  async function load() {
    const { data } = await supabase.from("profile_photos")
      .select("id, path, is_main, status, position, no_filter, is_favorite, is_cover")
      .eq("user_id", me).order("is_main", { ascending: false }).order("position");
    const list = (data ?? []) as Photo[];
    setPhotos(list);
    onChange?.(list.length);
    let map: Record<string, string> = {};
    if (list.length) {
      const { data: s } = await supabase.storage.from("profile-photos").createSignedUrls(list.map((p) => p.path), 3600);
      map = Object.fromEntries((s ?? []).map((x) => [x.path, x.signedUrl]));
      setUrls(map);
    }
    const cover = list.find((p) => p.is_cover);
    onCover?.(cover ? map[cover.path] ?? null : null);
    const { data: st } = await supabase.from("photo_reward_state").select("max_rewarded").eq("user_id", me).maybeSingle();
    setRewarded(st?.max_rewarded ?? 0);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  async function claimRewards() {
    const { data } = await supabase.rpc("claim_photo_rewards");
    const earned = (data as { earned?: number } | null)?.earned ?? 0;
    if (earned > 0) {
      setToast(`+${earned} rositas por tus fotos`);
      setTimeout(() => setToast(null), 3500);
      window.dispatchEvent(new Event("rositas:changed"));
    }
  }

  async function uploadOne(file: Blob) {
    if (file.size > 25 * 1024 * 1024) throw new Error("Alguna imagen es demasiado grande");
    const blob = await compressToBlob(file, 1600, 0.86); // recomprime y elimina EXIF/GPS
    const path = `${me}/${randomName("jpg")}`;
    const up = await supabase.storage.from("profile-photos").upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (up.error) throw new Error("No se pudo subir la foto");
    const ins = await supabase.from("profile_photos").insert({ user_id: me, path });
    if (ins.error) {
      await supabase.storage.from("profile-photos").remove([path]);
      throw new Error(ins.error.message.includes("máximo") ? "Has alcanzado el máximo de fotos" : "No se pudo guardar la foto");
    }
  }

  async function upload(files: Blob[]) {
    const room = max - photos.length;
    const list = files.slice(0, room);
    if (!list.length) return;
    setBusy(true); setError(null);
    try {
      for (let i = 0; i < list.length; i++) {
        setProgress(list.length > 1 ? `Subiendo ${i + 1} de ${list.length}…` : "Subiendo…");
        await uploadOne(list[i]);
      }
      if (files.length > room) setError(`Solo caben ${max} fotos: se han subido ${list.length}.`);
    } catch (e) { setError((e as Error).message); }
    await load();
    await claimRewards();
    await load();
    setProgress(null); setBusy(false);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (initialBlob) upload([initialBlob]); }, [initialBlob]);

  async function run(fn: () => PromiseLike<{ error: unknown }>, msg: string) {
    setBusy(true); setError(null);
    const r = await fn();
    if (r.error) setError(msg);
    await load(); setBusy(false);
  }
  const setMain = (id: string) => run(() => supabase.rpc("set_main_photo", { photo: id }), "No se pudo cambiar la foto principal");
  const toggleNoFilter = (p: Photo) => run(() => supabase.from("profile_photos").update({ no_filter: !p.no_filter }).eq("id", p.id), "No se pudo guardar la etiqueta");
  const toggleFlag = (p: Photo, flag: "favorite" | "cover") =>
    run(() => supabase.rpc("set_photo_flag", { photo: p.id, flag, on_off: flag === "favorite" ? !p.is_favorite : !p.is_cover }), "No se pudo guardar la etiqueta");

  async function remove(p: Photo) {
    if (!confirm("¿Eliminar esta foto?")) return;
    setBusy(true);
    await supabase.from("profile_photos").delete().eq("id", p.id);
    await supabase.storage.from("profile-photos").remove([p.path]);
    const rest = photos.filter((x) => x.id !== p.id);
    if (p.is_main && rest[0]) await supabase.rpc("set_main_photo", { photo: rest[0].id });
    await load(); setBusy(false);
  }

  const shown = photos.filter((p) => filter === "all" || (filter === "no_filter" ? p.no_filter : p.is_favorite));
  const counts = { all: photos.length, no_filter: photos.filter((p) => p.no_filter).length, favorite: photos.filter((p) => p.is_favorite).length };
  const next = rewarded < 10 ? 10 : rewarded < 20 ? 20 : null;

  return (
    <div>
      {/* Progreso y reglas de recompensa */}
      <div className="mb-4 rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-semibold">{photos.length}/{max} fotos</span>
          <span className="text-xs text-ink/55">{next ? `Bonus +20 al llegar a ${next}` : "Bonus de galería conseguidos"}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={photos.length}>
          <div className="h-full rounded-full bg-gradient-to-r from-cyan to-rose-500 transition-all" style={{ width: `${(photos.length / max) * 100}%` }} />
        </div>
        <p className="mt-2 text-xs text-ink/55">+5 rositas por cada foto nueva y +20 al llegar a 10 y a 20 fotos. Cada foto se premia una sola vez: borrar y volver a subir no da más.</p>
      </div>

      {toast && <p role="status" className="mb-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">🌹 {toast}</p>}
      {error && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>}

      <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar fotos">
        {([["all", "Todas"], ["no_filter", "Sin filtro"], ["favorite", "Mi favorita"]] as [Filter, string][]).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${filter === k ? "border-cyan bg-cyan/15 text-cyan" : "border-white/15 text-ink/70 hover:border-white/30"}`}>
            {label} <span className="opacity-60">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {shown.map((p) => (
          <figure key={p.id} className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-white/5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {urls[p.path] && <img src={urls[p.path]} alt="" className="h-full w-full object-cover" />}
            <div className="absolute left-1.5 top-1.5 flex max-w-[calc(100%-2.75rem)] flex-col items-start gap-1">
              {p.is_main && <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[9px] font-bold text-white">PRINCIPAL</span>}
              {p.is_cover && <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[9px] font-bold text-white">PORTADA</span>}
              {p.no_filter && <span className="rounded-full bg-black/70 px-2 py-0.5 text-[9px] font-bold text-cyan">SIN FILTRO</span>}
            </div>
            <button type="button" disabled={busy} onClick={() => toggleFlag(p, "favorite")} aria-pressed={p.is_favorite}
              aria-label={p.is_favorite ? "Quitar de mi foto favorita" : "Marcar como mi foto favorita"}
              className={`absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full text-base ${p.is_favorite ? "bg-amber-400 text-black" : "bg-black/55 text-white/80"}`}>★</button>
            {p.status !== "approved" && <span className="absolute inset-x-1.5 bottom-[4.6rem] rounded-lg bg-black/75 px-2 py-1 text-center text-[10px] text-white">{p.status === "pending" ? "En revisión" : "Rechazada"}</span>}
            <div className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-1 bg-gradient-to-t from-black/80 to-transparent p-1.5 pt-5">
              <button type="button" disabled={busy} onClick={() => toggleNoFilter(p)} aria-pressed={p.no_filter}
                className={`rounded-lg py-1 text-[10px] font-semibold ${p.no_filter ? "bg-cyan text-black" : "bg-[rgba(255,255,255,.9)] text-black"}`}>Sin filtro</button>
              <button type="button" disabled={busy} onClick={() => toggleFlag(p, "cover")} aria-pressed={p.is_cover}
                className={`rounded-lg py-1 text-[10px] font-semibold ${p.is_cover ? "bg-violet-500 text-white" : "bg-[rgba(255,255,255,.9)] text-black"}`}>Portada</button>
              {!p.is_main && p.status === "approved"
                ? <button type="button" disabled={busy} onClick={() => setMain(p.id)} className="rounded-lg bg-[rgba(255,255,255,.9)] py-1 text-[10px] font-semibold text-black">Principal</button>
                : <span />}
              <button type="button" disabled={busy} onClick={() => remove(p)} className="rounded-lg bg-[rgba(255,255,255,.9)] py-1 text-[10px] font-semibold text-[#c0122e]">Eliminar</button>
            </div>
          </figure>
        ))}
        {filter === "all" && photos.length < max && (
          <label className={`flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-cyan/40 bg-white/5 text-center text-xs text-ink/60 hover:border-cyan ${busy ? "pointer-events-none opacity-60" : ""}`}>
            {busy ? <span className="h-6 w-6 animate-spin rounded-full border-2 border-cyan/30 border-t-cyan" /> : <span className="text-3xl leading-none text-cyan">+</span>}
            <span>{busy ? progress ?? "Guardando…" : "Añadir fotos"}</span>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" data-testid="photo-input"
              onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) upload(f); }} />
          </label>
        )}
        {shown.length === 0 && filter !== "all" && <p className="col-span-3 py-6 text-center text-sm text-ink/55">No hay fotos con esta etiqueta todavía.</p>}
      </div>
      <p className="mt-3 text-xs text-ink/50">Puedes elegir varias fotos a la vez. Al subirlas eliminamos los datos de ubicación (EXIF). Todas las fotos pueden ser revisadas por moderación.</p>
    </div>
  );
}
