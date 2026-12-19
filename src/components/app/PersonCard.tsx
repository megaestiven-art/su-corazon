"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "./AccountProvider";
import { MatchModal } from "./MatchModal";
import { HeartLogo } from "@/components/HeartLogo";
import { IconChat, IconShield, IconUser } from "./Icons";

export type CardPerson = {
  id: string; display_name: string; age: number; city: string; distance_km?: number | null; bio?: string; interests?: string[];
  photo?: string; online?: boolean; recently_active?: boolean; is_demo?: boolean; photo_verified?: boolean; liked?: boolean; conversation_id?: string | null;
};

/** Tarjeta de persona: foto grande, nombre, edad, ciudad, bio breve, intereses, estado, corazón, información y chat. */
export function PersonCard({ p, myPhoto, compact = false }: { p: CardPerson; myPhoto?: string; compact?: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const { toast, refresh } = useAccount();
  const [liked, setLiked] = useState(!!p.liked);
  const [pop, setPop] = useState(0);
  const [conv, setConv] = useState<string | null>(p.conversation_id ?? null);
  const [match, setMatch] = useState(false);

  async function heart() {
    if (liked) return;
    const { data, error } = await supabase.rpc("like_profile", { target: p.id });
    if (error) return toast(error.message, "error");
    if (!data.ok) return toast("Has usado tus corazones de hoy. Vuelve mañana o hazte Premium.", "error");
    setLiked(true); setPop((n) => n + 1); refresh();
    if (data.matched) { setConv(data.conversation_id); setMatch(true); } else toast(`Le has enviado un corazón a ${p.display_name}`);
  }

  return (
    <article className="card group relative overflow-hidden" data-testid="person-card">
      <Link href={`/u/${p.id}`} className={`relative block ${compact ? "aspect-[4/5]" : "aspect-[3/4]"} overflow-hidden bg-rose-50`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.photo ? <img src={p.photo} alt={`Foto de ${p.display_name}`} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center"><HeartLogo size={56} /></div>}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent p-3 pt-16 text-white">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-lg font-semibold leading-tight">{p.display_name}, {p.age}</h3>
            {p.photo_verified && <IconShield size={15} className="text-sky-300" />}
          </div>
          <p className="text-xs text-white/80">{p.city}{p.distance_km != null && ` · a unos ${p.distance_km} km`}</p>
          {!compact && p.bio && <p className="mt-1 line-clamp-2 text-xs text-white/85">{p.bio}</p>}
          {!compact && !!p.interests?.length && <div className="mt-1.5 flex flex-wrap gap-1">{p.interests.slice(0, 3).map((t) => <span key={t} className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] backdrop-blur">{t}</span>)}</div>}
        </div>
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
          {(p.online || p.recently_active) && <span className="flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{p.online ? "En línea" : "Activo hoy"}</span>}
          {p.is_demo && <span className="demo-badge">Demo</span>}
        </div>
        {pop > 0 && <span key={pop} className="photo-heart-pop absolute left-1/2 top-1/2"><HeartLogo size={70} /></span>}
      </Link>
      <div className="flex items-center justify-between gap-1 p-2">
        <button onClick={heart} aria-label={liked ? "Corazón enviado" : `Enviar un corazón a ${p.display_name}`} aria-pressed={liked}
          className={`flex h-10 flex-1 items-center justify-center rounded-full transition ${liked ? "bg-rose-50" : "bg-gradient-to-br from-rose-400 to-rose-600 hover:scale-[1.03]"}`}>
          <HeartLogo size={22} variant={liked ? "color" : "white"} />
        </button>
        <Link href={`/u/${p.id}`} aria-label={`Ver perfil de ${p.display_name}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 text-ink/70 hover:bg-ink/10"><IconUser size={19} /></Link>
        {conv ? <Link href={`/chat/${conv}`} aria-label={`Chatear con ${p.display_name}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 text-rose-600 hover:bg-ink/10"><IconChat size={19} /></Link>
          : <button onClick={() => toast("Podréis chatear cuando los dos os enviéis un corazón")} aria-label="Chat disponible tras la conexión" className="flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 text-ink/35"><IconChat size={19} /></button>}
      </div>
      {match && conv && <MatchModal myPhoto={myPhoto} other={{ name: p.display_name, photo: p.photo }} conversationId={conv} onClose={() => setMatch(false)} />}
    </article>
  );
}
