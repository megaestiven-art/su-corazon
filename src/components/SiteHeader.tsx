import Link from "next/link";
import { Brand } from "./HeartLogo";
import { createClient } from "@/lib/supabase/server";

const links = [
  { href: "/como-funciona", label: "Cómo funciona" },
  { href: "/precios", label: "Precios" },
  { href: "/seguridad", label: "Seguridad" },
  { href: "/preguntas-frecuentes", label: "Preguntas" },
];

export async function SiteHeader() {
  // Si Supabase no responde o falta configuración, la web pública se muestra igual (como visitante)
  let data: { user: unknown } = { user: null };
  try { data = (await (await createClient()).auth.getUser()).data; } catch (e) { console.error("SiteHeader:", (e as Error).message); }
  return (
    <header className="sticky top-0 z-40 border-b border-rose-100/70 bg-cream/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" aria-label="Inicio"><Brand /></Link>
        <nav className="hidden items-center gap-7 text-sm text-ink/70 md:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className="transition hover:text-rose-600">{l.label}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          {data.user ? (
            <Link href="/inicio" className="btn btn-primary !px-5 !py-2.5 text-sm">Entrar a la app</Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost !px-4 !py-2.5 whitespace-nowrap text-sm">Iniciar sesión</Link>
              <Link href="/registro" className="btn btn-primary hidden !px-5 !py-2.5 text-sm sm:inline-flex">Registrarse</Link>
            </>
          )}
          <details className="relative md:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full bg-white shadow-sm" aria-label="Menú">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </summary>
            <div className="card absolute right-0 mt-2 flex w-56 flex-col p-2 text-sm fade-in">
              {links.map((l) => <Link key={l.href} href={l.href} className="rounded-xl px-3 py-2.5 hover:bg-rose-50">{l.label}</Link>)}
              {!data.user && <Link href="/registro" className="rounded-xl px-3 py-2.5 font-semibold text-rose-600 hover:bg-rose-50">Registrarse</Link>}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
