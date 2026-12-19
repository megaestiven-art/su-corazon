import { useId } from "react";

// Logotipo original: corazón grande con un corazón pequeño exactamente en su centro.
// Ambos comparten la misma forma (HEART), el interior está escalado alrededor del centro
// geométrico del exterior, así que quedan perfectamente centrados y simétricos.
export const HEART =
  "M50 88C24 69 7 53 7 33 7 19 18 9 31 9c8.6 0 15.2 4.4 19 11.2C53.8 13.4 60.4 9 69 9c13 0 24 10 24 24 0 20-17 36-43 55Z";
// centro del recuadro del corazón: x=50, y=(9+88)/2=48.5
const INNER = "translate(50 48.5) scale(.36) translate(-50 -48.5)";

type Props = { size?: number; animated?: boolean; className?: string; title?: string; variant?: "color" | "white" };

export function HeartLogo({ size = 40, animated = false, className = "", title, variant = "color" }: Props) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={`heart-logo ${animated ? "heart-logo--beat" : ""} ${className}`}
    >
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2=".9" y2="1">
          <stop offset="0" stopColor="#ff4d5e" />
          <stop offset=".45" stopColor="#e3001b" />
          <stop offset="1" stopColor="#8c0010" />
        </linearGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset=".5" stopColor="#d4a03c" />
          <stop offset="1" stopColor="#fff1c1" />
        </linearGradient>
        <radialGradient id={`p${id}`} cx=".4" cy=".3" r=".8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#efe6ec" />
        </radialGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".6" />
          <stop offset=".45" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="heart-logo__outer">
        <path d={HEART} fill={variant === "white" ? "#fff" : `url(#g${id})`} stroke={variant === "white" ? "none" : `url(#r${id})`} strokeWidth="2.4" strokeLinejoin="round" />
        {variant === "color" && <path d={HEART} fill={`url(#s${id})`} transform="translate(50 40) scale(.86 .62) translate(-50 -40)" />}
      </g>
      <g transform={INNER}>
        <path className="heart-logo__inner" d={HEART} fill={variant === "white" ? "#e3001b" : `url(#p${id})`} stroke={variant === "white" ? "none" : `url(#r${id})`} strokeWidth="5" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function Brand({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <HeartLogo size={size} animated title="Su Corazón" />
      <span className="whitespace-nowrap font-display text-xl tracking-tight text-ink">
        Su <span className="text-rose-600">Corazón</span>
      </span>
    </span>
  );
}

export function HeartLoader({ label = "Cargando…" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-ink/60">
      <HeartLogo size={56} animated className="heart-glow" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

/** Logotipo ilustrado (imagen original de la marca) para tamaños grandes: portada, registro, coincidencias. */
export function BrandHeart({ size = 160, className = "", priority = false }: { size?: number; className?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/corazon.webp" width={size} height={size} alt="Su Corazón" className={`brand-heart select-none ${className}`} fetchPriority={priority ? "high" : "auto"} draggable={false} />
  );
}
