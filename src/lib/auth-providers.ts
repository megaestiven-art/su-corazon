import "server-only";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase/env";

export type Providers = { facebook: boolean; apple: boolean; phone: boolean };

// Pregunta a Supabase qué métodos de acceso están activados (Authentication → Providers).
// Así los botones solo funcionan cuando de verdad están configurados.
export async function enabledProviders(): Promise<Providers> {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY }, next: { revalidate: 300 } });
    const j = await r.json();
    const e = j?.external ?? {};
    return { facebook: !!e.facebook, apple: !!e.apple, phone: !!e.phone };
  } catch {
    return { facebook: false, apple: false, phone: false };
  }
}
