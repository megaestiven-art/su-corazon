"use client";
import { useEffect } from "react";
import { HeartLogo } from "@/components/HeartLogo";

/** Animación breve de recompensa: corazones flotantes + rositas ganadas. Ligera y desactivada con «reducir movimiento». */
export function Celebrate({ amount, title, onDone }: { amount: number; title: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2700); return () => clearTimeout(t); }, [onDone]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center">
      <div className="celebrate-card pointer-events-auto relative rounded-3xl bg-white px-8 py-6 text-center shadow-2xl" onClick={onDone}>
        {Array.from({ length: 8 }).map((_, i) => (
          <span key={i} className="float-heart" style={{ left: `${8 + i * 12}%`, top: "30%", animationDelay: `${i * 90}ms` }}><HeartLogo size={12 + (i % 3) * 6} /></span>
        ))}
        <span className="sparkle" style={{ left: 18, top: 14 }} /><span className="sparkle" style={{ right: 20, top: 30, animationDelay: ".6s" }} />
        <p className="text-4xl rose-pop" aria-hidden>🌹</p>
        <p className="rose-pop mt-1 font-display text-3xl text-rose-600">+{amount} rositas</p>
        <p className="mt-1 text-sm text-ink/70">{title}</p>
      </div>
    </div>
  );
}
