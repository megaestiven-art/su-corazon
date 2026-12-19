// Diagnóstico temporal: solo indica SI hay clave pública y si Supabase responde (sin mostrar claves). Se borrará.
import { SUPABASE_ANON_KEY } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET() {
  const out: Record<string, string> = { anonKey: SUPABASE_ANON_KEY ? SUPABASE_ANON_KEY.slice(0, 15) + "…" : "VACÍA" };
  try { const r = await (await createClient()).auth.getUser(); out.getUser = r.error ? r.error.message.slice(0, 120) : "ok"; }
  catch (e) { out.getUser = "throw: " + (e as Error).message.slice(0, 160); }
  return Response.json(out);
}
