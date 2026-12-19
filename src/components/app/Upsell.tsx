"use client";
import Link from "next/link";
import { IconCrown } from "./Icons";

export function Upsell({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/60 p-4 backdrop-blur-sm sm:items-center fade-in" onClick={onClose}>
      <div className="card w-full max-w-sm p-7 text-center pop-in" onClick={(e) => e.stopPropagation()}>
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-100 to-rose-200 text-rose-700"><IconCrown size={26} /></span>
        <h2 className="mt-4 font-display text-2xl">{title}</h2>
        <p className="mt-2 text-sm text-ink/60">{text}</p>
        <Link href="/suscripcion" className="btn btn-primary mt-6 w-full">Ver Premium y VIP</Link>
        <button onClick={onClose} className="mt-2 w-full py-2 text-sm text-ink/50">Ahora no</button>
      </div>
    </div>
  );
}
