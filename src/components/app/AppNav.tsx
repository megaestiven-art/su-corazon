"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartLogo } from "@/components/HeartLogo";
import { useAccount } from "./AccountProvider";
import { IconBell, IconChat, IconCompass, IconCrown, IconGame, IconHome, IconPin, IconRose, IconShield, IconUser, IconUsers } from "./Icons";

type I = { className?: string; size?: number };
const items: { href: string; label: string; short: string; Icon: (p: I) => React.ReactNode; badge?: "messages"; also?: string[]; wideOnly?: boolean; mobileOnly?: boolean }[] = [
  { href: "/inicio", label: "Inicio", short: "Inicio", Icon: IconHome, also: ["/quieren-conocerte", "/conexiones", "/comunidad", "/ayuda", "/preguntas"] },
  { href: "/descubrir", label: "Descubrir", short: "Descubrir", Icon: IconCompass, also: ["/u"] },
  { href: "/encuentros", label: "Encuentros", short: "Encuentros", Icon: IconUsers },
  { href: "/cerca", label: "Cerca de ti", short: "Cerca", Icon: IconPin },
  { href: "/chat", label: "Mensajes", short: "Mensajes", Icon: IconChat, badge: "messages" },
  { href: "/juegos", label: "Juegos", short: "Juegos", Icon: IconGame, also: ["/voz"], wideOnly: true },
  { href: "/rositas", label: "Rositas", short: "Rositas", Icon: IconRose, mobileOnly: true },
  { href: "/perfil", label: "Mi perfil", short: "Perfil", Icon: IconUser, also: ["/ajustes", "/verificacion", "/suscripcion"] },
];

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="absolute -right-2 -top-1.5 min-w-[18px] rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white">{n > 99 ? "99+" : n}</span>;
}

function RoseCounter({ compact = false }: { compact?: boolean }) {
  const { roses } = useAccount();
  return (
    <Link href="/rositas" data-testid="rose-counter" aria-label={`${roses ?? 0} rositas. Ver saldo e historial`}
      className={`flex items-center gap-1.5 rounded-full border border-rose-200 bg-white font-semibold text-rose-700 shadow-sm transition hover:border-rose-400 ${compact ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm"}`}>
      <span aria-hidden>🌹</span><span key={roses ?? -1} className="rose-pop tabular-nums">{roses ?? "–"}</span>{!compact && <span className="font-normal text-ink/50">rositas</span>}
    </Link>
  );
}

function Bell() {
  const { summary } = useAccount();
  return (
    <Link href="/notificaciones" aria-label="Notificaciones" className="relative rounded-full p-2 text-ink/70 hover:bg-white">
      <IconBell size={21} /><Badge n={summary?.unread_notifications ?? 0} />
    </Link>
  );
}

export function AppNav() {
  const path = usePathname();
  const { summary } = useAccount();
  const count = (b?: "messages") => (b === "messages" ? summary?.unread_messages ?? 0 : 0);
  const active = (h: string, also: string[] = []) => [h, ...also].some((x) => path === x || path.startsWith(x + "/"));
  const plan = summary?.plan ?? "free";
  return (
    <>
      {/* escritorio / tablet */}
      <header className="sticky top-0 z-40 hidden border-b border-rose-100 bg-cream/85 backdrop-blur md:block">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
          <Link href="/inicio" className="flex shrink-0 items-center gap-2"><HeartLogo size={32} animated /><span className="hidden font-display text-xl lg:inline">Su <span className="text-rose-600">Corazón</span></span></Link>
          <nav className="mx-auto flex items-center gap-0.5" aria-label="Navegación principal">
            {items.filter((x) => !x.mobileOnly).map(({ href, label, short, Icon, badge, also, wideOnly }) => (
              <Link key={href} href={href} aria-label={label} title={label} aria-current={active(href, also) ? "page" : undefined} className={`relative items-center gap-1.5 rounded-full px-3 py-2 text-sm transition ${wideOnly ? "hidden xl:flex" : "flex"} ${active(href, also) ? "bg-white font-semibold text-rose-600 shadow-sm" : "text-ink/70 hover:bg-white/70"}`}>
                <span className="relative"><Icon size={18} /><Badge n={count(badge)} /></span><span className="hidden lg:inline">{short}</span>
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1.5">
            <RoseCounter />
            <Bell />
            {summary?.is_admin && <Link href="/admin" aria-label="Administración" className="rounded-full p-2 text-ink/70 hover:bg-white"><IconShield size={19} /></Link>}
            <Link href="/suscripcion" aria-label={plan === "free" ? "Hazte Premium" : `Plan ${plan}`} className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold ${plan === "free" ? "bg-ink text-white" : "bg-gradient-to-r from-amber-200 to-rose-200 text-ink"}`}>
              <IconCrown size={16} /><span className="hidden xl:inline">{plan === "free" ? "Premium" : plan.toUpperCase()}</span>
            </Link>
          </div>
        </div>
      </header>
      {/* móvil: barra superior compacta + navegación inferior */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-rose-100 bg-cream/90 px-3 backdrop-blur md:hidden">
        <Link href="/inicio" className="flex items-center gap-1.5"><HeartLogo size={28} animated /><span className="font-display text-lg">Su <span className="text-rose-600">Corazón</span></span></Link>
        <div className="flex items-center gap-1">
          <RoseCounter compact />
          <Bell />
          {summary?.is_admin && <Link href="/admin" aria-label="Administración" className="rounded-full p-1.5 text-ink/70"><IconShield size={19} /></Link>}
          <Link href="/suscripcion" aria-label="Planes" className={`rounded-full p-1.5 ${plan === "free" ? "text-ink/70" : "text-amber-600"}`}><IconCrown size={19} /></Link>
        </div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-rose-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Navegación principal">
        <ul className="grid grid-cols-7">
          {items.filter((x) => !x.wideOnly).map(({ href, short, Icon, badge, also }) => (
            <li key={href}>
              <Link href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] leading-tight ${active(href, also) ? "font-semibold text-rose-600" : "text-ink/55"}`} aria-current={active(href, also) ? "page" : undefined}>
                <span className="relative"><Icon size={22} /><Badge n={count(badge)} /></span>{short}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
