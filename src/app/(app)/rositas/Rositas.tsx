"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { BrandHeart } from "@/components/HeartLogo";
import { IconCheck, IconPlay, IconX } from "@/components/app/Icons";
import { timeAgo } from "@/lib/photos";

type Task = { key: string; title: string; description: string; category: string; amount: number; daily_limit: number | null; done_today: number; done_ever: boolean };
export type RoseData = { balance: number; lifetime: number; earned_today: number; daily_cap: number; history: { amount: number; kind: string; description: string; balance_after: number; created_at: string }[]; tasks: Task[] };
export type Challenge = { key: string; title: string; target: number; reward: number; progress: number; claimed: boolean };

const taskLink: Record<string, string> = { answer_question: "/preguntas", play_game: "/juegos" };

export function Rositas({ initial, challenges: ch0, videosEnabled, costs }: { initial: RoseData; challenges: Challenge[]; videosEnabled: boolean; costs: { mystery: number; admirer: number } }) {
  const supabase = useMemo(() => createClient(), []);
  const { setRoses, celebrate, toast } = useAccount();
  const [d, setD] = useState(initial);
  const [ch, setCh] = useState(ch0);
  const [hideVideos, setHideVideos] = useState(false);
  useEffect(() => { setRoses(initial.balance); setHideVideos(localStorage.getItem("sc_hide_videos") === "1"); }, [initial.balance, setRoses]);

  async function reload() {
    const [{ data }, { data: c }] = await Promise.all([supabase.rpc("my_roses"), supabase.rpc("my_challenges")]);
    if (data) { setD(data); setRoses(data.balance); }
    if (c) setCh(c);
  }
  async function claim(c: Challenge) {
    const { data, error } = await supabase.rpc("claim_challenge", { challenge: c.key });
    if (error) return toast(error.message, "error");
    if (data.earned > 0) celebrate(data.earned, `Reto completado: ${c.title}`); else toast("Has alcanzado el tope diario de rositas", "error");
    reload();
  }

  const activity = d.tasks.filter((t) => t.category !== "profile" && t.category !== "video" && t.category !== "welcome");
  const profile = d.tasks.filter((t) => t.category === "profile");
  const video = d.tasks.find((t) => t.category === "video");

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-rose-500 via-rose-600 to-rose-700 p-6 text-white shadow-lg md:p-8">
        <div className="absolute -right-6 -top-6 opacity-90"><BrandHeart size={150} /></div>
        <p className="text-sm uppercase tracking-widest text-white/70">Tu saldo</p>
        <p className="mt-1 font-display text-6xl" data-testid="rose-balance"><span aria-hidden>🌹</span> {d.balance}</p>
        <p className="mt-1 text-white/80">ROSITAS</p>
        <div className="mt-5 max-w-sm">
          <div className="flex justify-between text-xs text-white/75"><span>Ganadas hoy</span><span>{d.earned_today} / {d.daily_cap}</span></div>
          <div className="mt-1 h-2 rounded-full bg-white/25"><div className="h-full rounded-full bg-amber-300" style={{ width: `${Math.min(100, (d.earned_today / d.daily_cap) * 100)}%` }} /></div>
        </div>
        <p className="mt-4 max-w-lg text-xs text-white/70">Las rositas son una moneda virtual de la plataforma: no tienen valor monetario, no se compran y no se pueden retirar ni cambiar por dinero.</p>
      </section>

      <section>
        <h2 className="font-display text-2xl">¿En qué puedo usarlas?</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Link href="/quieren-conocerte" className="card p-4 hover:bg-rose-50/40"><p className="font-semibold">Descubrir quién quiere conocerte</p><p className="text-sm text-ink/60">{costs.admirer} rositas por persona (gratis con Premium)</p></Link>
          <Link href="/quieren-conocerte#misteriosos" className="card p-4 hover:bg-rose-50/40"><p className="font-semibold">Desbloquear perfiles misteriosos</p><p className="text-sm text-ink/60">{costs.mystery} rositas por perfil</p></Link>
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl">Retos de hoy</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {ch.map((c) => (
            <li key={c.key} className="card p-4" data-testid="challenge">
              <div className="flex items-start justify-between gap-3"><p className="font-semibold">{c.title}</p><span className="shrink-0 text-sm font-bold text-rose-600">+{c.reward} 🌹</span></div>
              <div className="mt-3 h-2 rounded-full bg-rose-50"><div className="h-full rounded-full bg-rose-500" style={{ width: `${(c.progress / c.target) * 100}%` }} /></div>
              <div className="mt-2 flex items-center justify-between text-xs text-ink/60"><span>{c.progress} / {c.target}</span>
                {c.claimed ? <span className="flex items-center gap-1 font-semibold text-emerald-700"><IconCheck size={14} />Conseguido</span>
                  : c.progress >= c.target ? <button onClick={() => claim(c)} className="btn btn-primary !px-3 !py-1 text-xs">Cobrar</button> : <span>En curso</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-display text-2xl">Gana rositas cada día</h2>
        <ul className="mt-3 divide-y divide-rose-50 overflow-hidden rounded-3xl bg-white shadow-sm">
          {activity.map((t) => (
            <li key={t.key} className="flex items-center justify-between gap-3 p-4 text-sm">
              <div><p className="font-semibold">{t.title}</p><p className="text-xs text-ink/55">{t.description}{t.daily_limit ? ` · ${t.done_today}/${t.daily_limit} hoy` : ""}</p></div>
              <div className="flex items-center gap-3"><span className="font-bold text-rose-600">+{t.amount}</span>
                {taskLink[t.key] && (t.daily_limit == null || t.done_today < t.daily_limit) && <Link href={taskLink[t.key]} className="btn btn-ghost !px-3 !py-1 text-xs">Ir</Link>}
                {t.daily_limit != null && t.done_today >= t.daily_limit && <IconCheck size={18} className="text-emerald-600" />}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-display text-2xl">Completa tu perfil</h2>
        <p className="text-sm text-ink/60">Cada apartado se recompensa una sola vez.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {profile.map((t) => (
            <li key={t.key} className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">
              <span className={t.done_ever ? "text-ink/45 line-through" : ""}>{t.title}</span>
              <span className={`text-xs font-bold ${t.done_ever ? "text-ink/35" : "text-rose-600"}`}>{t.done_ever ? "cobrado" : `+${t.amount}`}</span>
            </li>
          ))}
        </ul>
        <Link href="/perfil" className="mt-3 inline-block text-sm font-semibold text-rose-600">Ir a mi perfil →</Link>
      </section>

      {!hideVideos && (
        <section className="card relative p-5" data-testid="videos">
          <button onClick={() => { setHideVideos(true); localStorage.setItem("sc_hide_videos", "1"); }} aria-label="Cerrar sección de vídeos" className="absolute right-3 top-3 rounded-full p-1.5 text-ink/40 hover:bg-ink/5"><IconX size={18} /></button>
          <h2 className="text-sm font-bold uppercase tracking-wide">Consigue rositas viendo vídeos</h2>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-ink to-rose-900 text-white"><IconPlay size={26} /></div>
            <div className="text-sm">
              <p>Vídeo patrocinado · aprox. 30 s</p>
              <p className="font-semibold text-rose-600">+{video?.amount ?? 10} rositas{video?.daily_limit ? ` · ${video.done_today}/${video.daily_limit} hoy` : ""}</p>
              <button disabled={!videosEnabled} className="btn btn-dark mt-2 !px-4 !py-1.5 text-xs">VER VÍDEO</button>
            </div>
          </div>
          {!videosEnabled && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Todavía no disponible: los vídeos recompensados se activarán cuando se conecte un proveedor de anuncios. Solo se darán rositas por vídeos completados y verificados por el proveedor.</p>}
          <p className="mt-2 text-xs text-ink/45">Es opcional: puedes cerrar esta sección y seguir usando la plataforma sin ver anuncios.</p>
        </section>
      )}

      <section>
        <h2 className="font-display text-2xl">Historial</h2>
        {d.history.length ? (
          <ul className="mt-3 divide-y divide-rose-50 overflow-hidden rounded-3xl bg-white shadow-sm" data-testid="rose-history">
            {d.history.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div><p>{h.description}</p><p suppressHydrationWarning className="text-xs text-ink/45">{timeAgo(h.created_at)}</p></div>
                <div className="text-right"><p className={`font-bold ${h.amount > 0 ? "text-emerald-600" : "text-rose-600"}`}>{h.amount > 0 ? "+" : ""}{h.amount}</p><p className="text-[11px] text-ink/40">saldo {h.balance_after}</p></div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-ink/60">Aún no tienes movimientos.</p>}
      </section>
    </div>
  );
}
