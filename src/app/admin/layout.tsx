import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/server";
import { HeartLogo } from "@/components/HeartLogo";

export const metadata = { title: "Administración", robots: { index: false } };
export const dynamic = "force-dynamic";

const nav = [["/admin", "Resumen"], ["/admin/usuarios", "Usuarios"], ["/admin/denuncias", "Denuncias"], ["/admin/fotos", "Fotos"], ["/admin/verificaciones", "Verificaciones"], ["/admin/suscripciones", "Suscripciones"], ["/admin/ajustes", "Planes y límites"], ["/admin/mensajes", "Contacto"], ["/admin/registro", "Registro de acciones"]];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin(); // los usuarios normales son redirigidos; cada acción vuelve a comprobarlo
  return (
    <div className="min-h-dvh bg-[#faf6f4]">
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-ink text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <HeartLogo size={26} /><span className="font-display text-lg">Su Corazón · <span className="text-rose-300">Admin</span></span>
          <Link href="/inicio" className="ml-auto text-sm text-white/70 hover:text-white">Volver a la app</Link>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[210px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">{nav.map(([href, label]) => <Link key={href} href={href} className="whitespace-nowrap rounded-xl px-3 py-2 text-sm text-ink/70 hover:bg-white hover:text-ink">{label}</Link>)}</nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
