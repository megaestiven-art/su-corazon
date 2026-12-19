// Diagnóstico temporal: indica SOLO el tipo de cada clave (nunca su valor).
export const dynamic = "force-dynamic";
function kind(v?: string) {
  if (!v) return "vacía";
  if (v.startsWith("sb_publishable_")) return "sb_publishable";
  if (v.startsWith("sb_secret_")) return "sb_secret";
  if (v.startsWith("eyJ")) return "jwt";
  if (v.startsWith("https://")) return v.trim() === "https://zjwrhcmffofewujhgbnp.supabase.co" ? "url-correcta" : "url-distinta";
  return "otro";
}
export function GET() {
  return Response.json({
    NEXT_PUBLIC_SUPABASE_URL: kind(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: kind(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    SUPABASE_SERVICE_ROLE_KEY: kind(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
}
