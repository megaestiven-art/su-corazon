"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "./AccountProvider";
import { IconCheck } from "./Icons";

export type Completion = { percent: number; items: { key: string; title: string; amount: number; done: boolean; claimed: boolean }[] };

/** «TU PERFIL ESTÁ COMPLETADO AL X %» — el servidor decide qué está completo y cada recompensa se cobra una sola vez. */
export function ProfileProgress({ initial, compact = false }: { initial: Completion; compact?: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const { celebrate, setRoses, toast } = useAccount();
  const [c, setC] = useState(initial);
  const [busy, setBusy] = useState(false);
  const claimable = c.items.filter((i) => i.done && !i.claimed);
  const pending = c.items.filter((i) => !i.done);

  async function claim() {
    setBusy(true);
    const { data, error } = await supabase.rpc("claim_profile_rewards");
    setBusy(false);
    if (error) return toast(error.message, "error");
    setC(data.completion); setRoses(data.balance);
    if (data.earned > 0) celebrate(data.earned, data.completion.percent >= 100 ? "¡Enhorabuena! Has completado tu perfil" : "Recompensa por completar tu perfil");
    else toast("No hay recompensas nuevas por cobrar");
  }

  return (
    <section className="card p-5" data-testid="profile-progress">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide">Tu perfil está completado al <span className="text-rose-600">{c.percent} %</span></h2>
        {claimable.length > 0 && <button onClick={claim} disabled={busy} className="btn btn-primary !px-4 !py-2 text-sm">Cobrar {claimable.reduce((s, i) => s + i.amount, 0)} 🌹</button>}
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-rose-50" role="progressbar" aria-valuenow={c.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso del perfil">
        <div className="h-full rounded-full bg-gradient-to-r from-rose-400 via-rose-500 to-amber-400 transition-[width] duration-700" style={{ width: `${c.percent}%` }} />
      </div>
      {c.percent >= 100 ? <p className="mt-3 text-sm text-emerald-700">¡Perfil completo! Así tienes muchas más posibilidades de conectar.</p> : (
        <ul className={`mt-4 grid gap-2 ${compact ? "" : "sm:grid-cols-2"}`}>
          {(compact ? pending.slice(0, 3) : c.items).map((i) => (
            <li key={i.key} className="flex items-center justify-between gap-2 rounded-xl bg-cream px-3 py-2 text-sm">
              <span className={`flex items-center gap-2 ${i.done ? "text-ink/50 line-through" : ""}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full ${i.done ? "bg-emerald-500 text-white" : "border border-ink/20"}`}>{i.done && <IconCheck size={13} />}</span>{i.title}
              </span>
              <span className={`shrink-0 text-xs font-semibold ${i.claimed ? "text-ink/35" : "text-rose-600"}`}>{i.claimed ? "cobrado" : `+${i.amount} 🌹`}</span>
            </li>
          ))}
        </ul>
      )}
      {compact && pending.length > 0 && <Link href="/perfil" className="mt-3 inline-block text-sm font-semibold text-rose-600">Completar mi perfil →</Link>}
    </section>
  );
}
