"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { HeartLogo } from "@/components/HeartLogo";
import { IconLock, IconShield } from "@/components/app/Icons";
import { timeAgo } from "@/lib/photos";

type Item = {
  slot: string; unlocked: boolean; id?: string; display_name?: string; initial?: string; age: number; city: string; distance_km?: number | null;
  bio?: string; interests?: string[]; main_photo_path?: string | null; photo_reaction?: boolean; liked_at?: string; is_demo?: boolean; photo_verified?: boolean;
};
type Admirers = { premium: boolean; cost: number; list: Item[] };

export function Unlocks({ admirers, mystery, mysteryCost }: { admirers: Admirers; mystery: Item[]; mysteryCost: number }) {
  const supabase = useMemo(() => createClient(), []);
  const { roses, setRoses, toast } = useAccount();
  const [adm, setAdm] = useState(admirers.list);
  const [mys, setMys] = useState(mystery);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState<{ item: Item; kind: "admirer" | "mystery"; cost: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);

  useEffect(() => {
    const paths = [...adm, ...mys].filter((i) => i.unlocked && i.main_photo_path && !urls[i.main_photo_path]).map((i) => i.main_photo_path!);
    if (!paths.length) return;
    supabase.storage.from("profile-photos").createSignedUrls(paths, 3600).then(({ data }) => setUrls((u) => ({ ...u, ...Object.fromEntries((data ?? []).map((x) => [x.path, x.signedUrl])) })));
  }, [adm, mys, urls, supabase]);

  async function confirmUnlock() {
    if (!ask) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("unlock_slot", { slot: ask.item.slot });
    if (error) { setBusy(false); toast(error.message, "error"); return; }
    if (typeof data.balance === "number") setRoses(data.balance);
    const [a, m] = await Promise.all([supabase.rpc("my_admirers"), supabase.rpc("mystery_profiles")]);
    if (a.data) setAdm(a.data.list);
    if (m.data) setMys(m.data);
    setRevealed(ask.item.slot); setAsk(null); setBusy(false);
    toast(ask.cost ? `Perfil desbloqueado por ${ask.cost} rositas` : "Perfil desbloqueado");
  }

  const card = (i: Item, kind: "admirer" | "mystery", cost: number) => (
    <article key={i.slot} className="card overflow-hidden" data-testid={`${kind}-card`}>
      <div className="relative aspect-[4/5] overflow-hidden bg-rose-100">
        {i.unlocked ? (
          // eslint-disable-next-line @next/next/no-img-element
          i.main_photo_path && urls[i.main_photo_path] ? <img src={urls[i.main_photo_path]} alt={`Foto de ${i.display_name}`} className={`h-full w-full object-cover ${revealed === i.slot ? "unlock-reveal" : ""}`} /> : <div className="flex h-full items-center justify-center"><HeartLogo size={48} /></div>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/blur/${i.slot}`} alt="" aria-hidden className="h-full w-full object-cover" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/25 text-white"><span className="rounded-full bg-white/90 p-3 text-rose-600"><IconLock size={22} /></span><span className="text-xs font-semibold">Perfil bloqueado</span></div>
          </>
        )}
        {i.photo_reaction && <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-rose-600">❤️ a tu foto</span>}
        {i.is_demo && <span className="demo-badge absolute left-2 top-2">Demo</span>}
      </div>
      <div className="space-y-1 p-3">
        <p className="font-semibold">{i.unlocked ? i.display_name : `${i.initial}•••`}, {i.age} {i.photo_verified && <IconShield size={14} className="inline text-sky-600" />}</p>
        <p suppressHydrationWarning className="text-xs text-ink/60">{i.city}{i.distance_km != null && ` · a unos ${i.distance_km} km`}{i.liked_at && ` · ${timeAgo(i.liked_at)}`}</p>
        {kind === "admirer" && <p className="text-xs text-ink/70">Hay una persona que ha sentido curiosidad por ti.</p>}
        {i.bio && <p className="line-clamp-2 text-xs text-ink/70">{i.bio}</p>}
        {!!i.interests?.length && <div className="flex flex-wrap gap-1 pt-1">{i.interests.slice(0, 3).map((t) => <span key={t} className="chip !px-2 !py-0.5 !text-[10px]">{t}</span>)}</div>}
        <div className="pt-2">
          {i.unlocked && i.id ? <Link href={`/u/${i.id}`} className="btn btn-primary w-full !py-2 text-sm">{kind === "admirer" ? "Descubrir quién es" : "Ver perfil"}</Link>
            : <button onClick={() => setAsk({ item: i, kind, cost })} className="btn btn-dark w-full !py-2 text-sm">DESBLOQUEAR {cost ? `· ${cost} 🌹` : ""}</button>}
        </div>
      </div>
    </article>
  );

  return (
    <div className="space-y-10">
      <section>
        <h1 className="font-display text-3xl">PERSONAS QUE QUIEREN CONOCERTE</h1>
        <p className="mt-1 text-sm text-ink/60">{admirers.premium ? "Con tu plan Premium las ves todas sin gastar rositas." : `Descubre a cada persona por ${admirers.cost} rositas, o hazte Premium para verlas todas.`}</p>
        {adm.length ? <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{adm.map((i) => card(i, "admirer", admirers.premium ? 0 : admirers.cost))}</div>
          : <div className="card mt-5 flex flex-col items-center p-8 text-center"><HeartLogo size={44} /><p className="mt-3 max-w-sm text-sm text-ink/60">Todavía nadie te ha enviado un corazón. Completa tu perfil y añade fotos: así es mucho más fácil que alguien se fije en ti.</p></div>}
        {!admirers.premium && adm.some((i) => !i.unlocked) && <Link href="/suscripcion" className="mt-3 inline-block text-sm font-semibold text-rose-600">Ver todas con Premium →</Link>}
      </section>

      <section id="misteriosos">
        <h2 className="font-display text-3xl">Perfiles misteriosos de hoy</h2>
        <p className="mt-1 text-sm text-ink/60">Personas que podrían interesarte. Desbloquea su perfil completo por {mysteryCost} rositas. Se renuevan cada día.</p>
        {mys.length ? <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{mys.map((i) => card(i, "mystery", mysteryCost))}</div>
          : <p className="card mt-5 p-6 text-center text-sm text-ink/60">No hay perfiles misteriosos disponibles hoy. Vuelve mañana.</p>}
      </section>

      {ask && (
        <div role="dialog" aria-modal="true" aria-labelledby="unlock-title" className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 p-6 backdrop-blur-sm fade-in" onClick={() => !busy && setAsk(null)}>
          <div className="card w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600"><IconLock size={26} /></span>
            <h2 id="unlock-title" className="mt-3 font-display text-2xl">¿Desbloquear este perfil?</h2>
            {ask.cost ? <>
              <p className="mt-2 text-sm text-ink/70">Cuesta <b>{ask.cost} rositas</b>. Tienes <b>{roses ?? 0}</b>.</p>
              {(roses ?? 0) < ask.cost && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">No tienes rositas suficientes. <Link href="/rositas" className="font-semibold underline">Consigue más</Link></p>}
            </> : <p className="mt-2 text-sm text-ink/70">Incluido en tu plan Premium.</p>}
            <div className="mt-5 flex gap-3"><button onClick={() => setAsk(null)} disabled={busy} className="btn btn-ghost flex-1">Cancelar</button>
              <button onClick={confirmUnlock} disabled={busy || (ask.cost > 0 && (roses ?? 0) < ask.cost)} className="btn btn-primary flex-1" data-testid="confirm-unlock">Desbloquear</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
