"use client";
import { createBrowserClient } from "@supabase/ssr";

// Solo claves PÚBLICAS (URL y anon/publishable). La clave secreta nunca llega al navegador.
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
