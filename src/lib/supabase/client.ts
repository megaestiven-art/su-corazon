"use client";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./env";
import { createBrowserClient } from "@supabase/ssr";

// Solo claves PÚBLICAS (URL y anon/publishable). La clave secreta nunca llega al navegador.
export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
