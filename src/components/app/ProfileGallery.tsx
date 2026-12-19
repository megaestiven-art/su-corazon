"use client";
import { useState } from "react";
import { PhotoManager } from "./PhotoManager";

/** Portada del perfil + galería. La portada es una foto de la galería marcada como «Portada». */
export function ProfileGallery({ me }: { me: string }) {
  const [cover, setCover] = useState<string | null>(null);
  return (
    <>
      <div className="relative mb-5 aspect-[3/1] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-violet-900/60 via-space to-cyan/20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && <img src={cover} alt="Portada del perfil" className="h-full w-full object-cover" />}
        {!cover && <p className="absolute inset-0 grid place-items-center px-6 text-center text-xs text-ink/60">Sin portada. Pulsa «Portada» en una de tus fotos para usarla aquí.</p>}
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold tracking-wide text-cyan">PORTADA</span>
      </div>
      <PhotoManager me={me} onCover={setCover} />
    </>
  );
}
