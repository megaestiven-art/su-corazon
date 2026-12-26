/** Dirección pública de la web para correos y pagos. localhost solo se usa en desarrollo. */
export function publicOrigin(requestOrigin: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(configured ?? "");
  // En Vercel nunca se acepta localhost, aunque la variable se haya copiado de .env.example.
  if (configured && !(process.env.VERCEL && isLocal)) return configured;
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return requestOrigin;
}

/** Solo acepta rutas internas. «//sitio» y «/\\sitio» llevarían a otra web. */
export function safePath(path: string | null | undefined, fallback = "/inicio"): string {
  if (!path || !path.startsWith("/")) return fallback;
  try {
    const base = "http://interno.invalid";
    const url = new URL(path, base);
    return url.origin === base ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
