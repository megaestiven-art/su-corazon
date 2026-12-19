import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { signPaths, timeAgo } from "@/lib/photos";
import { Avatar } from "@/components/app/Avatar";
import { HeartLogo } from "@/components/HeartLogo";
import type { Conversation } from "@/lib/types";

export const metadata = { title: "Chat" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { supabase, user } = await requireUser("/chat");
  const { data } = await supabase.rpc("my_conversations");
  const convs = (data ?? []) as Conversation[];
  const urls = await signPaths(supabase, convs.map((c) => c.other_photo));
  const fresh = convs.filter((c) => !c.last_at);
  const active = convs.filter((c) => c.last_at);
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl">Mensajes</h1>
      {fresh.length > 0 && (
        <section className="mt-5">
          <h2 className="text-sm font-semibold text-ink/60">Nuevas conexiones</h2>
          <ul className="mt-3 flex gap-4 overflow-x-auto pb-2">{fresh.map((c) => (
            <li key={c.conversation_id}><Link href={`/chat/${c.conversation_id}`} className="flex w-16 flex-col items-center gap-1 text-xs"><span className="rounded-full p-0.5 ring-2 ring-rose-400"><Avatar src={c.other_photo ? urls[c.other_photo] : undefined} name={c.other_name} size={58} lastActive={c.other_last_active} /></span><span className="w-full truncate text-center">{c.other_name}</span></Link></li>
          ))}</ul>
        </section>
      )}
      <ul className="mt-5 space-y-2">
        {active.map((c) => (
          <li key={c.conversation_id}>
            <Link href={`/chat/${c.conversation_id}`} className="card flex items-center gap-4 p-3 transition hover:bg-rose-50/40">
              <Avatar src={c.other_photo ? urls[c.other_photo] : undefined} name={c.other_name} size={54} lastActive={c.other_last_active} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2"><p className="font-semibold">{c.other_name}</p><span className="text-xs text-ink/40">{c.last_at && timeAgo(c.last_at)}</span></div>
                <p className={`truncate text-sm ${c.unread ? "font-semibold text-ink" : "text-ink/55"}`}>{c.last_sender === user.id && "Tú: "}{c.last_body ?? "📷 Foto"}</p>
              </div>
              {c.unread > 0 && <span className="rounded-full bg-rose-500 px-2 text-xs font-bold text-white">{c.unread}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {!convs.length && (
        <div className="card mt-6 flex flex-col items-center p-10 text-center"><HeartLogo size={48} /><p className="mt-4 text-sm text-ink/60">Solo puedes escribir a personas con las que tienes una conexión mutua. ¡Empieza descubriendo!</p><Link href="/descubrir" className="btn btn-primary mt-6">Descubrir</Link></div>
      )}
    </div>
  );
}
