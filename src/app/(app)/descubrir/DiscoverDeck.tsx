"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { MatchModal } from "@/components/app/MatchModal";
import { Upsell } from "@/components/app/Upsell";
import { HeartLogo, HeartLoader } from "@/components/HeartLogo";
import { IconBolt, IconFilter, IconStar, IconUndo, IconX, IconShield } from "@/components/app/Icons";
import { genders, relationshipGoals } from "@/config/site";
import type { DiscoverProfile, Gender, Goal, Profile } from "@/lib/types";

type Adv = { only_verified: boolean; goal: Goal | ""; language: string };

export function DiscoverDeck({ me, myPhoto }: { me: Profile; myPhoto?: string }) {
  const supabase = useMemo(() => createClient(), []);
  const { summary, refresh, toast } = useAccount();
  const premium = summary?.plan && summary.plan !== "free";
  const [queue, setQueue] = useState<DiscoverProfile[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [match, setMatch] = useState<{ name: string; photo?: string; conversationId: string } | null>(null);
  const [upsell, setUpsell] = useState<{ title: string; text: string } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [adv, setAdv] = useState<Adv>({ only_verified: false, goal: "", language: "" });
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<"left" | "right" | null>(null);
  const [burst, setBurst] = useState(0);
  const start = useRef({ x: 0, y: 0 });
  const busy = useRef(false);

  const load = useCallback(async (a: Adv = adv) => {
    setLoading(true);
    const { data, error } = await supabase.rpc("discover_profiles", {
      max_results: 20, only_verified: a.only_verified, goal: a.goal || null, language: a.language || null,
    });
    if (error) toast("No se pudieron cargar perfiles", "error");
    const list = (data ?? []) as DiscoverProfile[];
    setQueue(list);
    const paths = list.map((p) => p.main_photo_path).filter(Boolean) as string[];
    if (paths.length) {
      const { data: s } = await supabase.storage.from("profile-photos").createSignedUrls(paths, 3600);
      setUrls(Object.fromEntries((s ?? []).map((x) => [x.path, x.signedUrl])));
    }
    setLoading(false);
  }, [supabase, adv, toast]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const current = queue[0];

  function advance(dir: "left" | "right") {
    setLeaving(dir);
    setTimeout(() => {
      setLeaving(null); setDrag({ x: 0, y: 0, active: false });
      setQueue((q) => { const n = q.slice(1); if (n.length < 3) setTimeout(() => load(), 0); return n; });
    }, 260);
  }

  async function like() {
    if (!current || busy.current) return;
    busy.current = true;
    const { data, error } = await supabase.rpc("like_profile", { target: current.id });
    busy.current = false;
    if (error) { toast(error.message, "error"); return; }
    if (!data.ok && data.reason === "limit") {
      setDrag({ x: 0, y: 0, active: false });
      setUpsell({ title: "Has usado tus Me gusta de hoy", text: `Tu plan incluye ${data.limit} Me gusta cada 24 horas. Con Premium tienes muchos más.` });
      return;
    }
    setBurst((b) => b + 1);
    if (data.matched) setMatch({ name: current.display_name, photo: current.main_photo_path ? urls[current.main_photo_path] : undefined, conversationId: data.conversation_id });
    refresh();
    advance("right");
  }

  async function pass() {
    if (!current || busy.current) return;
    busy.current = true;
    const { error } = await supabase.rpc("pass_profile", { target: current.id });
    busy.current = false;
    if (error) { toast(error.message, "error"); return; }
    advance("left");
  }

  async function undo() {
    if (!premium) { setUpsell({ title: "Deshacer es Premium", text: "¿Has pasado a alguien sin querer? Con Premium puedes recuperar tu última acción." }); return; }
    const { data, error } = await supabase.rpc("undo_last_action");
    if (error) { toast(error.message, "error"); return; }
    if (!data.ok) { toast("No hay nada que deshacer"); return; }
    toast("Última acción deshecha"); refresh(); load();
  }

  async function favorite() {
    if (!current) return;
    const { error } = await supabase.from("favorites").insert({ user_id: me.id, target_id: current.id });
    toast(error ? (error.code === "23505" ? "Ya está en favoritos" : "No se pudo guardar") : `${current.display_name} guardado en favoritos`, error && error.code !== "23505" ? "error" : "ok");
  }

  async function boost() {
    if (!premium) { setUpsell({ title: "Destaca tu perfil", text: "Aparece primero en Descubrir durante 30 minutos. Incluido en Premium y VIP." }); return; }
    const { data, error } = await supabase.rpc("boost_profile");
    if (error) toast(error.message, "error");
    else if (!data.ok) toast("Has usado tus destacados de este mes", "error");
    else toast("¡Perfil destacado durante 30 minutos!");
  }

  // gestos de deslizar
  function onDown(e: React.PointerEvent) { start.current = { x: e.clientX, y: e.clientY }; setDrag({ x: 0, y: 0, active: true }); (e.target as Element).setPointerCapture?.(e.pointerId); }
  function onMove(e: React.PointerEvent) { if (drag.active) setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true }); }
  function onUp() {
    if (!drag.active) return;
    if (drag.x > 110) like(); else if (drag.x < -110) pass(); else setDrag({ x: 0, y: 0, active: false });
    if (Math.abs(drag.x) <= 110) return;
    setDrag((d) => ({ ...d, active: false }));
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (match || upsell || filtersOpen) return; if (e.key === "ArrowRight") like(); if (e.key === "ArrowLeft") pass(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  const tx = leaving === "right" ? 600 : leaving === "left" ? -600 : drag.x;
  const remaining = summary ? Math.max(0, summary.daily_like_limit - summary.likes_today) : null;

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl">Descubrir</h1>
          {remaining !== null && <p className="text-xs text-ink/50">{remaining} Me gusta disponibles hoy · plan {summary?.plan === "free" ? "Gratis" : summary?.plan.toUpperCase()}</p>}
        </div>
        <button onClick={() => setFiltersOpen(true)} className="btn btn-ghost !px-4 !py-2 text-sm"><IconFilter size={18} />Filtros</button>
      </div>

      {!me.main_photo_path && (
        <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Aún no tienes foto: los demás no pueden verte. <Link href="/perfil" className="font-semibold underline">Añadir foto</Link></p>
      )}

      <div className="relative aspect-[3/4] w-full select-none">
        {loading && !current ? <HeartLoader label="Buscando personas…" /> : !current ? (
          <div className="card flex h-full flex-col items-center justify-center p-8 text-center">
            <HeartLogo size={56} animated className="heart-glow" />
            <h2 className="mt-5 font-display text-2xl">No hay más perfiles por ahora</h2>
            <p className="mt-2 text-sm text-ink/60">Amplía la distancia o la edad en los filtros, o vuelve más tarde: cada día se une gente nueva.</p>
            <button onClick={() => setFiltersOpen(true)} className="btn btn-primary mt-6">Ajustar filtros</button>
          </div>
        ) : (
          queue.slice(0, 2).reverse().map((p) => {
            const top = p.id === current.id;
            return (
              <article
                key={p.id}
                data-testid={top ? "discover-card" : undefined}
                className="card absolute inset-0 touch-none overflow-hidden"
                style={top ? { transform: `translate(${tx}px, ${drag.y * 0.2}px) rotate(${tx / 18}deg)`, transition: drag.active ? "none" : "transform .26s ease" } : { transform: "scale(.95) translateY(12px)" }}
                onPointerDown={top ? onDown : undefined} onPointerMove={top ? onMove : undefined} onPointerUp={top ? onUp : undefined} onPointerCancel={top ? onUp : undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.main_photo_path && urls[p.main_photo_path] && <img src={urls[p.main_photo_path]} alt={`Foto de ${p.display_name}`} draggable={false} className="h-full w-full object-cover" />}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 pt-24 text-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-2xl font-semibold">{p.display_name}, {p.age}</h2>
                    {p.photo_verified && <span title="Fotos verificadas" className="flex items-center gap-1 rounded-full bg-sky-500/90 px-2 py-0.5 text-[11px] font-semibold"><IconShield size={12} />Verificado</span>}
                    {p.is_demo && <span className="demo-badge">Demo</span>}
                    {p.boosted && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-ink">Destacado</span>}
                  </div>
                  <p className="text-sm text-white/80">{p.city}{p.distance_km != null && ` · a unos ${p.distance_km} km`} · {relationshipGoals[p.relationship_goal]}</p>
                  {p.bio && <p className="mt-2 line-clamp-2 text-sm text-white/90">{p.bio}</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">{p.interests.slice(0, 4).map((t) => <span key={t} className="rounded-full bg-white/20 px-2.5 py-1 text-xs backdrop-blur">{t}</span>)}</div>
                  {top && <Link href={`/u/${p.id}`} className="mt-3 inline-block text-xs font-semibold underline" onPointerDown={(e) => e.stopPropagation()}>Ver perfil completo</Link>}
                </div>
                {top && drag.x > 40 && <span className="absolute left-5 top-6 rotate-[-12deg] rounded-xl border-4 border-emerald-400 px-3 py-1 text-2xl font-black text-emerald-400">ME GUSTA</span>}
                {top && drag.x < -40 && <span className="absolute right-5 top-6 rotate-[12deg] rounded-xl border-4 border-rose-300 px-3 py-1 text-2xl font-black text-rose-300">PASO</span>}
              </article>
            );
          })
        )}
        {burst > 0 && <span key={burst} className="float-heart left-1/2 top-1/2 z-20 -translate-x-1/2"><HeartLogo size={72} /></span>}
      </div>

      <div className="mt-6 flex items-center justify-center gap-3">
        <button onClick={undo} aria-label="Deshacer (Premium)" className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-amber-500 shadow-md transition hover:scale-105"><IconUndo size={20} /></button>
        <button onClick={pass} disabled={!current} aria-label="Pasar" className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-ink/60 shadow-lg transition hover:scale-105 disabled:opacity-40"><IconX size={28} /></button>
        <button onClick={favorite} disabled={!current} aria-label="Añadir a favoritos" className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-sky-500 shadow-md transition hover:scale-105 disabled:opacity-40"><IconStar size={20} /></button>
        <button onClick={like} disabled={!current} aria-label="Me gusta" className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-rose-400 to-rose-600 shadow-lg shadow-rose-300 transition hover:scale-105 disabled:opacity-40"><HeartLogo size={34} variant="white" /></button>
        <button onClick={boost} aria-label="Destacar perfil" className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-violet-500 shadow-md transition hover:scale-105"><IconBolt size={20} /></button>
      </div>
      <p className="mt-3 text-center text-xs text-ink/40">Desliza o usa las flechas ← → del teclado</p>

      {filtersOpen && <Filters me={me} adv={adv} premium={!!premium} onClose={() => setFiltersOpen(false)} onApply={(a) => { setAdv(a); setFiltersOpen(false); load(a); }} />}
      {match && <MatchModal myPhoto={myPhoto} other={{ name: match.name, photo: match.photo }} conversationId={match.conversationId} onClose={() => setMatch(null)} />}
      {upsell && <Upsell {...upsell} onClose={() => setUpsell(null)} />}
    </div>
  );
}

function Filters({ me, adv, premium, onClose, onApply }: { me: Profile; adv: Adv; premium: boolean; onClose: () => void; onApply: (a: Adv) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [ageMin, setAgeMin] = useState(me.age_min);
  const [ageMax, setAgeMax] = useState(me.age_max);
  const [dist, setDist] = useState(me.max_distance_km);
  const [seeking, setSeeking] = useState<Gender[]>(me.seeking);
  const [a, setA] = useState(adv);
  const [saving, setSaving] = useState(false);

  async function apply() {
    setSaving(true);
    await supabase.from("profiles").update({ age_min: Math.min(ageMin, ageMax), age_max: Math.max(ageMin, ageMax), max_distance_km: dist, seeking }).eq("id", me.id);
    Object.assign(me, { age_min: Math.min(ageMin, ageMax), age_max: Math.max(ageMin, ageMax), max_distance_km: dist, seeking });
    setSaving(false);
    onApply(premium ? a : { only_verified: false, goal: "", language: "" });
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Filtros" className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/50 backdrop-blur-sm sm:items-center fade-in" onClick={onClose}>
      <div className="card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-b-none p-6 sm:rounded-b-3xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-2xl">Filtros</h2>
        <div className="mt-5 space-y-5">
          <div>
            <span className="label">Edad: {Math.min(ageMin, ageMax)} – {Math.max(ageMin, ageMax)}</span>
            <div className="flex gap-3"><input aria-label="Edad mínima" type="range" min={18} max={100} value={ageMin} onChange={(e) => setAgeMin(+e.target.value)} className="w-full accent-rose-500" /><input aria-label="Edad máxima" type="range" min={18} max={100} value={ageMax} onChange={(e) => setAgeMax(+e.target.value)} className="w-full accent-rose-500" /></div>
          </div>
          <div><span className="label">Distancia máxima: {dist >= 1000 ? "sin límite" : `${dist} km`}</span><input aria-label="Distancia" type="range" min={5} max={1000} step={5} value={dist} onChange={(e) => setDist(+e.target.value)} className="w-full accent-rose-500" /></div>
          <div><span className="label">Quiero ver</span><div className="flex flex-wrap gap-2">{(Object.keys(genders) as Gender[]).map((g) => (
            <button type="button" key={g} onClick={() => setSeeking((s) => s.includes(g) ? s.filter((x) => x !== g) : [...s, g])} className={`chip !px-4 !py-2 ${seeking.includes(g) ? "!bg-rose-500 !text-white" : ""}`}>{genders[g]}</button>
          ))}</div><p className="mt-1 text-xs text-ink/50">Sin selección = todas las personas.</p></div>

          <div className={`rounded-2xl border p-4 ${premium ? "border-rose-100" : "border-dashed border-amber-300 bg-amber-50/50"}`}>
            <p className="flex items-center justify-between text-sm font-semibold">Filtros avanzados {!premium && <Link href="/suscripcion" className="text-xs text-amber-700 underline">Premium</Link>}</p>
            <fieldset disabled={!premium} className="mt-3 space-y-3 disabled:opacity-50">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={a.only_verified} onChange={(e) => setA({ ...a, only_verified: e.target.checked })} className="accent-rose-600" />Solo perfiles verificados</label>
              <select aria-label="Busca" className="input" value={a.goal} onChange={(e) => setA({ ...a, goal: e.target.value as Goal | "" })}><option value="">Cualquier objetivo</option>{Object.entries(relationshipGoals).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <input aria-label="Idioma" className="input" placeholder="Idioma (p. ej. Inglés)" value={a.language} onChange={(e) => setA({ ...a, language: e.target.value })} />
            </fieldset>
          </div>
        </div>
        <div className="mt-6 flex gap-3"><button onClick={onClose} className="btn btn-ghost flex-1">Cancelar</button><button onClick={apply} disabled={saving} className="btn btn-primary flex-1">Aplicar</button></div>
      </div>
    </div>
  );
}
