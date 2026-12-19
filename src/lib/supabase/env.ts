// Configuración pública de Supabase. La URL y la clave publishable no son secretas.
const DEFAULT_URL = "https://zjwrhcmffofewujhgbnp.supabase.co";

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
// En local se usa http://127.0.0.1:54321; si la variable no es una dirección, se usa la del proyecto en la nube
export const SUPABASE_URL = rawUrl && /^https?:\/\//.test(rawUrl) ? rawUrl : DEFAULT_URL;
// Si falta, no se rompe el arranque (middleware); el cliente avisará al usar Supabase.
export const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

/** Clave secreta de servidor; solo se acepta si de verdad es secreta. */
export function serviceKey(): string {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!k || k.startsWith("sb_publishable_")) {
    throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (sb_secret_…) en las variables de entorno del servidor");
  }
  return k;
}
