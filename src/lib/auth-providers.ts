import "server-only";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase/env";

export type Providers = { facebook: boolean; apple: boolean; phone: boolean };

/**
 * ENABLED_PROVIDERS (opcional) decide qué botones se ofrecen: "facebook,phone", "all" o "none".
 * Sin la variable se ofrecen todos los que estén activados en Supabase.
 */
function allowed(id: keyof Providers): boolean {
  const raw = process.env.ENABLED_PROVIDERS?.trim().toLowerCase();
  if (!raw || raw === "all") return true;
  return raw.split(",").map((x) => x.trim()).includes(id);
}

// Pregunta a Supabase qué métodos de acceso están activados (Authentication → Providers).
// Un botón solo se activa si además está permitido en ENABLED_PROVIDERS: así nunca lleva a un error.
export async function enabledProviders(): Promise<Providers> {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY }, next: { revalidate: 60 } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    const e = j?.external ?? {};
    return { facebook: !!e.facebook && allowed("facebook"), apple: !!e.apple && allowed("apple"), phone: !!e.phone && allowed("phone") };
  } catch (e) {
    console.error("auth-providers:", (e as Error).message);
    return { facebook: false, apple: false, phone: false };
  }
}
