"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { ReportDialog } from "@/components/app/ReportDialog";
import { MatchModal } from "@/components/app/MatchModal";
import { HeartLogo } from "@/components/HeartLogo";
import { IconShield, IconStar, IconBack } from "@/components/app/Icons";
import { genders, relationshipGoals, zodiacSigns, hasKidsOptions, wantsKidsOptions } from "@/config/site";
import type { Gender, Goal } from "@/lib/types";

export type PublicProfile = {
  id: string; display_name: string; age: number; city: string; distance_km: number | null; gender: Gender | null; bio: string;
  hobbies: string[]; interests: string[]; music: string[]; activities: string[]; languages: string[]; relationship_goal: Goal;
  photo_verified: boolean; is_demo: boolean; liked: boolean; favorite: boolean; match: { match_id: string; conversation_id: string } | null; photos: string[];
  zodiac_sign?: keyof typeof zodiacSigns | null; has_kids?: keyof typeof hasKidsOptions | null; wants_kids?: keyof typeof wantsKidsOptions | null;
  photo_tags?: { path: string; no_filter: boolean; favorite: boolean }[]; cover?: string | null;
};

export function ProfileView({ me, p, photos, tags = [], cover = null }: { me: string; p: PublicProfile; photos: string[]; tags?: { noFilter: boolean; favorite: boolean }[]; cover?: string | null }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const { toast, refresh } = useAccount();
  const [i, setI] = useState(0);
  const [liked, setLiked] = useState(p.liked);
  const [fav, setFav] = useState(p.favorite);
  const [report, setReport] = useState(false);
  const [match, setMatch] = useState<string | null>(null);
  const own = me === p.id;

  async function like() {
    const { data, error } = await supabase.rpc("like_profile", { target: p.id });
    if (error) return toast(error.message, "error");
    if (!data.ok) return toast("Has usado tus Me gusta de hoy", "error");
    setLiked(true); refresh();
    if (data.matched) setMatch(data.conversation_id); else toast(`Le has dado Me gusta a ${p.display_name}`);
  }
  async function toggleFav() {
    if (fav) await supabase.from("favorites").delete().eq("user_id", me).eq("target_id", p.id);
    else await supabase.from("favorites").insert({ user_id: me, target_id: p.id });
    setFav(!fav);
  }
  async function block() {
    if (!confirm(`¿Bloquear a ${p.display_name}?`)) return;
    await supabase.rpc("block_user", { target: p.id });
    toast("Usuario bloqueado"); router.replace("/descubrir");
  }

  const section = (title: string, items: string[]) => items.length > 0 && (
    <div><h3 className="text-sm font-semibold text-ink/60">{title}</h3><div className="mt-2 flex flex-wrap gap-1.5">{items.map((t) => <span key={t} className="chip">{t}</span>)}</div></div>
  );

  return (
    <div className="mx-auto max-w-4xl">
      <button onClick={() => router.back()} className="mb-3 flex items-center gap-1 text-sm text-ink/60"><IconBack size={18} />Volver</button>
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt={`Portada de ${p.display_name}`} className="mb-4 aspect-[3/1] w-full rounded-2xl border border-white/10 object-cover" />
      )}
      <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
        <div>
          <div className="card relative aspect-[4/5] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photos[i] ? <img src={photos[i]} alt={`Foto ${i + 1} de ${p.display_name}`} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center bg-rose-50"><HeartLogo size={60} /></div>}
            {(tags[i]?.noFilter || tags[i]?.favorite) && <div className="absolute right-3 top-6 flex flex-col items-end gap-1">
              {tags[i]?.favorite && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-black">★ SU FAVORITA</span>}
              {tags[i]?.noFilter && <span className="rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-cyan">SIN FILTRO</span>}
            </div>}
            {photos.length > 12 && <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">{i + 1}/{photos.length}</span>}
            {photos.length > 1 && photos.length <= 12 && <div className="absolute inset-x-3 top-3 flex gap-1">{photos.map((_, k) => <button key={k} onClick={() => setI(k)} aria-label={`Foto ${k + 1}`} className={`h-1 flex-1 rounded-full ${k === i ? "bg-white" : "bg-white/45"}`} />)}</div>}
            {photos.length > 1 && <><button aria-label="Anterior" onClick={() => setI((i - 1 + photos.length) % photos.length)} className="absolute inset-y-0 left-0 w-1/3" /><button aria-label="Siguiente" onClick={() => setI((i + 1) % photos.length)} className="absolute inset-y-0 right-0 w-1/3" /></>}
            {p.is_demo && <span className="demo-badge absolute bottom-3 left-3">Perfil de demostración</span>}
          </div>
        </div>
        <div className="space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2"><h1 className="font-display text-4xl">{p.display_name}, {p.age}</h1>{p.photo_verified && <span className="flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700"><IconShield size={14} />Verificado</span>}</div>
            <p className="mt-1 text-ink/60">{p.city}{p.distance_km != null && !own && ` · a unos ${p.distance_km} km`}{p.gender && ` · ${genders[p.gender]}`}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="chip">Busca: {relationshipGoals[p.relationship_goal]}</span>
              {p.zodiac_sign && zodiacSigns[p.zodiac_sign] && <span className="chip">♈︎ {zodiacSigns[p.zodiac_sign]}</span>}
              {p.has_kids && hasKidsOptions[p.has_kids] && <span className="chip">{hasKidsOptions[p.has_kids]}</span>}
              {p.wants_kids && wantsKidsOptions[p.wants_kids] && <span className="chip">Hijos en el futuro: {wantsKidsOptions[p.wants_kids].replace(/^Sí, quiero$/, "sí").replace(/^No quiero$/, "no").toLowerCase()}</span>}
            </div>
          </div>
          {p.bio && <p className="whitespace-pre-wrap leading-relaxed text-ink/80">{p.bio}</p>}
          {section("Intereses", p.interests)}
          {section("Aficiones", p.hobbies)}
          {section("Música", p.music)}
          {section("Actividades", p.activities)}
          {section("Idiomas", p.languages)}

          {!own && (
            <div className="flex flex-wrap gap-3 pt-2">
              {p.match ? <Link href={`/chat/${p.match.conversation_id}`} className="btn btn-primary">Enviar mensaje</Link>
                : <button onClick={like} disabled={liked} className="btn btn-primary"><HeartLogo size={20} variant="white" />{liked ? "Te gusta" : "Me gusta"}</button>}
              <button onClick={toggleFav} className="btn btn-ghost"><IconStar size={18} className={fav ? "fill-amber-400 text-amber-500" : ""} />{fav ? "En favoritos" : "Favorito"}</button>
            </div>
          )}
          {!own && (
            <div className="flex gap-4 border-t border-rose-100 pt-4 text-sm text-ink/50">
              <button onClick={block} className="hover:text-ink">Bloquear</button>
              <button onClick={() => setReport(true)} className="hover:text-rose-600">Denunciar</button>
            </div>
          )}
          {own && <Link href="/perfil" className="btn btn-dark">Editar mi perfil</Link>}
        </div>
      </div>
      {report && <ReportDialog target={p.id} name={p.display_name} onClose={() => setReport(false)} onDone={(b) => { setReport(false); toast("Denuncia enviada. Gracias."); if (b) router.replace("/descubrir"); }} />}
      {match && <MatchModal other={{ name: p.display_name, photo: photos[0] }} conversationId={match} onClose={() => { setMatch(null); router.refresh(); }} />}
    </div>
  );
}
