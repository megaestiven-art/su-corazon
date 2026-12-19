import type { SupabaseClient } from "@supabase/supabase-js";

/** Zona horaria fija: el servidor (Vercel, UTC) y el navegador deben formatear igual para no romper la hidratación. */
export const TZ = "Europe/Madrid";

const TTL = 60 * 60; // 1 hora: las URLs firmadas caducan, las fotos nunca son públicas

/** Firma rutas del bucket privado y devuelve un mapa ruta -> URL temporal. */
export async function signPaths(supabase: SupabaseClient, paths: (string | null | undefined)[], bucket = "profile-photos") {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  const out: Record<string, string> = {};
  if (!list.length) return out;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(list, TTL);
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

export function isOnline(lastActive?: string | null) {
  return !!lastActive && Date.now() - new Date(lastActive).getTime() < 5 * 60_000;
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "ahora";
  const m = Math.round(s / 60); if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24); if (d < 7) return `hace ${d} d`;
  return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: TZ });
}
