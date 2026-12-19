// Configuración pública de Supabase. La URL y la clave publishable no son secretas.
const DEFAULT_URL = "https://zjwrhcmffofewujhgbnp.supabase.co";

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
export const SUPABASE_URL = rawUrl && rawUrl.startsWith("https://") ? rawUrl : DEFAULT_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

/** Clave secreta de servidor; solo se acepta si de verdad es secreta. */
export function serviceKey(): string {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!k || k.startsWith("sb_publishable_")) {
    throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (sb_secret_…) en las variables de entorno del servidor");
  }
  return k;
}
