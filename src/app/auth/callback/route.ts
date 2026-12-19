import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Destino de los enlaces de correo (confirmación de alta, recuperación de contraseña, cambio de correo).
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  let next = url.searchParams.get("next") ?? "/inicio";
  if (!next.startsWith("/") || next.startsWith("//")) next = "/inicio";

  const supabase = await createClient();
  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;

  if (ok && next === "/inicio") {
    // quien entra con enlace o código por primera vez puede guardar una contraseña para la próxima vez
    const { data } = await supabase.auth.getUser();
    if (data.user && !data.user.user_metadata?.has_password) next = "/restablecer?primera=1";
  }
  return NextResponse.redirect(new URL(ok ? next : "/login?error=enlace", url.origin));
}
