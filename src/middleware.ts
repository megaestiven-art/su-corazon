import { createServerClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/env";
import { NextResponse, type NextRequest } from "next/server";

const PRIVATE = ["/inicio", "/restablecer", "/cerca", "/rositas", "/juegos", "/voz", "/preguntas", "/quieren-conocerte", "/comunidad", "/ayuda", "/descubrir", "/conexiones", "/chat", "/notificaciones", "/perfil", "/ajustes", "/bienvenida", "/verificacion", "/u/", "/admin", "/suscripcion"];

export async function middleware(request: NextRequest) {
  try {
    return await guard(request);
  } catch (e) {
    // Si falta o es incorrecta la configuración de Supabase, no tumbamos toda la web:
    // las páginas públicas siguen funcionando y el error queda en los logs.
    console.error("middleware: revisa NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY —", (e as Error).message);
    return NextResponse.next({ request });
  }
}

async function guard(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // refresca la sesión y la valida con el servidor de Auth
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  if (!data.user && PRIVATE.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : p + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }
  // con la sesión iniciada se entra directo a la app (también al abrir la app instalada, que empieza en "/")
  if (data.user && (path === "/" || path === "/login" || path === "/registro")) {
    const url = request.nextUrl.clone();
    url.pathname = "/inicio";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon|brand/|icons/|manifest.webmanifest|manifest.json|sw.js|offline.html|robots.txt|sitemap.xml|demo/|api/stripe/webhook|api/rositas/video-callback).*)"],
};
