import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { BrandHeart } from "@/components/HeartLogo";
import { ProfileProgress, type Completion } from "@/components/app/ProfileProgress";
import { PersonCard } from "@/components/app/PersonCard";
import { IconCompass, IconPin, IconRose, IconGame, IconQuestion, IconUsers, IconPhone } from "@/components/app/Icons";

export const metadata = { title: "Inicio" };
export const dynamic = "force-dynamic";

type Mini = { id: string; display_name: string; age: number; city: string; main_photo_path: string | null; is_demo: boolean };
type Activity = { new_people: Mini[]; active_people: Mini[]; featured: Mini[]; my_new_matches: number; admirers: number; pending_games: number; my_turn_games: number };

export default async function Page() {
  const { supabase } = await requireUser("/inicio");
  const [{ data: act }, { data: comp }] = await Promise.all([supabase.rpc("home_activity"), supabase.rpc("profile_completion")]);
  const a = (act ?? { new_people: [], active_people: [], featured: [], my_new_matches: 0, admirers: 0, pending_games: 0, my_turn_games: 0 }) as Activity;
  const urls = await signPaths(supabase, [...a.new_people, ...a.active_people, ...a.featured].map((p) => p.main_photo_path));
  const row = (title: string, list: Mini[], extra?: { recently_active?: boolean }) => list.length > 0 && (
    <section>
      <h2 className="mb-3 font-display text-2xl">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.slice(0, 4).map((p) => <PersonCard key={p.id} compact p={{ ...p, photo: p.main_photo_path ? urls[p.main_photo_path] : undefined, ...extra }} />)}
      </div>
    </section>
  );

  const tiles = [
    { href: "/quieren-conocerte", title: "Quieren conocerte", text: a.admirers ? `${a.admirers} ${a.admirers === 1 ? "persona ha" : "personas han"} sentido curiosidad por ti` : "Descubre quién te envía corazones", Icon: IconUsers, hot: a.admirers > 0 },
    { href: "/juegos", title: "Juguemos juntos", text: a.pending_games + a.my_turn_games ? `${a.pending_games} invitaciones · ${a.my_turn_games} partidas esperan tu turno` : "5 juegos para romper el hielo", Icon: IconGame, hot: a.pending_games + a.my_turn_games > 0 },
    { href: "/preguntas", title: "¿Nos conocemos?", text: "Preguntas para descubrir afinidades", Icon: IconQuestion },
    { href: "/voz", title: "Conexiones por voz", text: "Conoce a alguien solo por su voz", Icon: IconPhone },
    { href: "/comunidad", title: "Comunidad", text: "Lo que se vive en nuestra comunidad", Icon: IconUsers },
  ];

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-white via-rose-50 to-blush p-6 shadow-sm md:p-10">
        <div className="grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
          <div>
            <h1 className="font-display text-4xl leading-tight md:text-5xl">UNA CONEXIÓN PUEDE <span className="text-rose-600">CAMBIARLO TODO.</span></h1>
            <p className="mt-3 max-w-lg text-ink/70">Descubre personas, comparte momentos y deja que las conexiones sucedan.</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
              <Link href="/descubrir" className="btn btn-primary !px-4 text-sm"><IconCompass size={18} />DESCUBRIR PERSONAS</Link>
              <Link href="/cerca" className="btn btn-ghost !px-4 text-sm"><IconPin size={18} />PERSONAS CERCA</Link>
              <Link href="/conexiones" className="btn btn-ghost !px-4 text-sm">MIS COINCIDENCIAS{a.my_new_matches > 0 && <span className="rounded-full bg-rose-500 px-1.5 text-[11px] text-white">{a.my_new_matches}</span>}</Link>
              <Link href="/rositas" className="btn btn-dark !px-4 text-sm"><IconRose size={18} />CONSEGUIR ROSITAS</Link>
            </div>
          </div>
          <div className="relative hidden justify-center md:flex">
            <span className="sparkle" style={{ left: "20%", top: "10%" }} /><span className="sparkle" style={{ right: "18%", top: "60%", animationDelay: ".9s" }} />
            <BrandHeart size={210} priority />
          </div>
        </div>
      </section>

      {comp && <ProfileProgress initial={comp as Completion} compact />}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {tiles.map(({ href, title, text, Icon, hot }) => (
          <Link key={href} href={href} className={`card flex items-start gap-3 p-4 transition hover:-translate-y-0.5 ${hot ? "ring-2 ring-rose-300" : ""}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><Icon size={20} /></span>
            <span><span className="block font-semibold">{title}</span><span className="text-xs text-ink/60">{text}</span></span>
          </Link>
        ))}
      </section>

      {row("Destacados", a.featured)}
      {row("Activos ahora", a.active_people, { recently_active: true })}
      {row("Recién llegados", a.new_people)}
      {!a.new_people.length && !a.active_people.length && (
        <p className="card p-6 text-center text-sm text-ink/60">Todavía no hay actividad cerca. Vuelve pronto: cada día se une gente nueva.</p>
      )}
      <p className="text-center text-xs text-ink/40">Los perfiles marcados como «Demo» son ejemplos de demostración, no personas reales.</p>
    </div>
  );
}
