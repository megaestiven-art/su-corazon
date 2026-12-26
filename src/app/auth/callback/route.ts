import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/site-url";

// Destino de los enlaces de correo (confirmación de alta, recuperación de contraseña, cambio de correo).
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const oauth = url.searchParams.get("via") === "oauth"; // Facebook o Apple
  let next = safePath(url.searchParams.get("next"));

  const supabase = await createClient();

  // Confirmación de alta con contraseña ("/bienvenida" = correos enviados antes de este cambio).
  // Si llega "code", Supabase ya ha confirmado el correo. No se canjea por una sesión porque eso solo
  // funciona en el navegador del registro, y el correo suele abrirse en otro dispositivo.
  if (!oauth && (next === "/login" || next === "/bienvenida")) {
    let confirmed = Boolean(code) && !url.searchParams.has("error");
    if (!confirmed && tokenHash && type) {
      confirmed = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
      if (confirmed) await supabase.auth.signOut({ scope: "local" });
    }
    return NextResponse.redirect(new URL(confirmed ? "/login?confirmado=1" : "/login?error=enlace", url.origin));
  }

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;

  if (ok && !oauth && next === "/inicio") {
    // quien entra con enlace o código por primera vez puede guardar una contraseña para la próxima vez
    const { data } = await supabase.auth.getUser();
    if (data.user && !data.user.user_metadata?.has_password) next = "/restablecer?primera=1";
  }
  return NextResponse.redirect(new URL(ok ? next : oauth ? "/login?error=proveedor" : "/login?error=enlace", url.origin));
}
