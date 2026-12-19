import Link from "next/link";
import { Brand } from "./HeartLogo";
import { site } from "@/config/site";

const cols = [
  { title: "Plataforma", links: [["/como-funciona", "Cómo funciona"], ["/precios", "Precios"], ["/seguridad", "Seguridad"], ["/preguntas-frecuentes", "Preguntas frecuentes"]] },
  { title: "Empresa", links: [["/sobre-nosotros", "Sobre nosotros"], ["/contacto", "Contacto"]] },
  { title: "Legal", links: [["/legal/aviso-legal", "Aviso legal"], ["/legal/privacidad", "Privacidad"], ["/legal/cookies", "Cookies"], ["/legal/terminos", "Términos"], ["/legal/normas-comunidad", "Normas de comunidad"]] },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-rose-100 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Brand />
          <p className="mt-4 max-w-xs text-sm text-ink/60">{site.description}</p>
          <p className="mt-4 text-xs font-semibold text-rose-700">Solo para mayores de 18 años.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h3 className="text-sm font-semibold">{c.title}</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink/60">
              {c.links.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-rose-600">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-rose-50 py-6 text-center text-xs text-ink/50">© {new Date().getFullYear()} {site.name}. Todos los derechos reservados.</div>
    </footer>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return <>{children}<SiteFooter /></>;
}
