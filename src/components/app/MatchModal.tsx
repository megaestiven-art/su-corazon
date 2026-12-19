"use client";
import Link from "next/link";
import { BrandHeart, HeartLogo } from "@/components/HeartLogo";

/** ¡TENÉIS UNA CONEXIÓN! — dos corazones que se unen sobre las fotos. */
export function MatchModal({ myPhoto, other, conversationId, onClose }: {
  myPhoto?: string; other: { name: string; photo?: string }; conversationId: string; onClose: () => void;
}) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="match-title" className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/85 p-6 backdrop-blur-sm fade-in" onClick={onClose}>
      <div className="relative w-full max-w-sm text-center text-white" onClick={(e) => e.stopPropagation()}>
        {Array.from({ length: 7 }).map((_, i) => (
          <span key={i} className="float-heart" style={{ left: `${10 + i * 13}%`, top: "45%", animationDelay: `${900 + i * 110}ms` }}><HeartLogo size={14 + (i % 3) * 6} /></span>
        ))}
        <h2 id="match-title" className="pop-in font-display text-4xl leading-tight">¡TENÉIS UNA CONEXIÓN!</h2>
        <p className="mt-2 text-white/70">A {other.name} y a ti os gustáis mutuamente.</p>
        <div className="relative mx-auto mt-8 flex h-48 w-72 items-center justify-center">
          {[myPhoto, other.photo].map((src, i) => (
            <div key={i} className={`absolute h-40 w-32 overflow-hidden rounded-3xl border-4 border-white bg-rose-200 shadow-2xl ${i ? "hearts-join-r" : "hearts-join-l"}`} style={{ left: i ? "auto" : 8, right: i ? 8 : "auto", rotate: i ? "8deg" : "-8deg" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {src && <img src={src} alt={i ? other.name : "Tú"} className="h-full w-full object-cover" />}
            </div>
          ))}
          {/* los dos corazones se acercan y se funden en el logotipo */}
          <span className="hearts-join-l absolute left-[38%] top-1/2 z-10 -translate-y-1/2 opacity-0" style={{ animationDelay: "250ms" }}><HeartLogo size={34} /></span>
          <span className="hearts-join-r absolute right-[38%] top-1/2 z-10 -translate-y-1/2 opacity-0" style={{ animationDelay: "250ms" }}><HeartLogo size={34} /></span>
          <span className="glow-ring pop-in relative z-20" style={{ animationDelay: "1s" }}><BrandHeart size={96} /></span>
          <span className="sparkle z-30" style={{ left: "40%", top: 10, animationDelay: "1.1s" }} /><span className="sparkle z-30" style={{ right: "36%", bottom: 16, animationDelay: "1.5s" }} />
        </div>
        <Link href={`/chat/${conversationId}`} className="btn btn-primary mt-10 w-full tracking-wide">EMPEZAR A CONVERSAR</Link>
        <button onClick={onClose} className="mt-3 w-full py-2 text-sm text-white/70">Seguir descubriendo</button>
      </div>
    </div>
  );
}
