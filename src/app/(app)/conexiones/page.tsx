import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { signPaths, timeAgo } from "@/lib/photos";
import { Avatar } from "@/components/app/Avatar";
import { HeartLogo } from "@/components/HeartLogo";
import { IconCrown } from "@/components/app/Icons";
import type { Conversation } from "@/lib/types";

export const metadata = { title: "Conexiones" };

type Liked = { locked: boolean; count: number; profiles: { id: string; display_name: string; age: number; city: string; main_photo_path: string | null; liked_at: string }[] };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "coincidencias" } = await searchParams;
  const { supabase, user } = await requireUser("/conexiones");
  const [{ data: convs }, { data: liked }, { data: favs }] = await Promise.all([
    supabase.rpc("my_conversations"),
    supabase.rpc("who_liked_me"),
    supabase.from("favorites").select("target_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  const matches = (convs ?? []) as Conversation[];
  const l = liked as Liked;
  // favoritos: datos públicos vía view_profile (respeta bloqueos/suspensiones)
  const favProfiles = (await Promise.all((favs ?? []).slice(0, 30).map(async (f) => (await supabase.rpc("view_profile", { target: f.target_id })).data)))
    .filter(Boolean) as { id: string; display_name: string; age: number; city: string; photos: string[] }[];
  const urls = await signPaths(supabase, [...matches.map((m) => m.other_photo), ...l.profiles.map((p) => p.main_photo_path), ...favProfiles.map((p) => p.photos[0])]);

  const tabs = [["coincidencias", `Coincidencias (${matches.length})`], ["me-gusta", `Les gustas (${l.count})`], ["favoritos", `Favoritos (${favProfiles.length})`]];
  return (
    <div>
      <h1 className="font-display text-3xl">Conexiones</h1>
      <nav className="mt-4 flex gap-2 overflow-x-auto">{tabs.map(([k, label]) => (
        <Link key={k} href={`/conexiones?tab=${k}`} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === k ? "bg-ink text-white" : "bg-white text-ink/70"}`}>{label}</Link>
      ))}</nav>

      {tab === "coincidencias" && (matches.length ? (
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {matches.map((m) => (
            <li key={m.match_id}>
              <Link href={`/chat/${m.conversation_id}`} className="card block overflow-hidden transition hover:-translate-y-0.5">
                <div className="relative aspect-[4/5] bg-rose-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.other_photo && urls[m.other_photo] && <img src={urls[m.other_photo]} alt={m.other_name} className="h-full w-full object-cover" />}
                  {m.unread > 0 && <span className="absolute right-2 top-2 rounded-full bg-rose-500 px-2 text-xs font-bold text-white">{m.unread}</span>}
                </div>
                <div className="p-3"><p className="font-semibold">{m.other_name}</p><p className="text-xs text-ink/50">Conexión {timeAgo(m.matched_at)}</p></div>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Empty text="Todavía no tienes coincidencias. Sigue descubriendo: cuando alguien a quien te guste también le gustes, aparecerá aquí." />)}

      {tab === "me-gusta" && (l.locked ? (
        <div className="card mt-6 p-8 text-center">
          <div className="mx-auto grid w-fit grid-cols-3 gap-2 blur-md" aria-hidden>{Array.from({ length: Math.min(6, Math.max(3, l.count)) }).map((_, i) => <div key={i} className="h-24 w-20 rounded-2xl bg-gradient-to-br from-rose-200 to-rose-400" />)}</div>
          <h2 className="mt-6 font-display text-2xl">{l.count ? `${l.count} ${l.count === 1 ? "persona te ha" : "personas te han"} dado Me gusta` : "Aún nadie te ha dado Me gusta"}</h2>
          <p className="mt-2 text-sm text-ink/60">Con Premium o VIP puedes ver quién es y conectar al instante.</p>
          <Link href="/suscripcion" className="btn btn-primary mt-6"><IconCrown size={18} />Ver quién es</Link>
        </div>
      ) : l.profiles.length ? (
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{l.profiles.map((p) => (
          <li key={p.id}><Link href={`/u/${p.id}`} className="card block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="aspect-[4/5] bg-rose-50">{p.main_photo_path && urls[p.main_photo_path] && <img src={urls[p.main_photo_path]} alt={p.display_name} className="h-full w-full object-cover" />}</div>
            <div className="p-3"><p className="font-semibold">{p.display_name}, {p.age}</p><p className="text-xs text-ink/50">{p.city} · {timeAgo(p.liked_at)}</p></div>
          </Link></li>
        ))}</ul>
      ) : <Empty text="Aún nadie te ha dado Me gusta. ¡Completa tu perfil para destacar!" />)}

      {tab === "favoritos" && (favProfiles.length ? (
        <ul className="mt-6 space-y-2">{favProfiles.map((p) => (
          <li key={p.id}><Link href={`/u/${p.id}`} className="card flex items-center gap-4 p-3"><Avatar src={urls[p.photos[0]]} name={p.display_name} size={56} /><div><p className="font-semibold">{p.display_name}, {p.age}</p><p className="text-xs text-ink/50">{p.city}</p></div></Link></li>
        ))}</ul>
      ) : <Empty text="Guarda perfiles con la estrella para verlos aquí más tarde." />)}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="card mt-6 flex flex-col items-center p-10 text-center"><HeartLogo size={48} /><p className="mt-4 max-w-sm text-sm text-ink/60">{text}</p><Link href="/descubrir" className="btn btn-primary mt-6">Descubrir personas</Link></div>;
}
