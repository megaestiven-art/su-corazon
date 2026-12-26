"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { Avatar } from "@/components/app/Avatar";
import { HeartLogo } from "@/components/HeartLogo";
import { timeAgo } from "@/lib/photos";

export type Notif = { id: string; type: string; actor_id: string | null; data: Record<string, string>; read_at: string | null; created_at: string; actor: { name: string; photo?: string } | null };

function describe(n: Notif): { text: string; href: string } {
  const who = n.actor?.name ?? "Alguien";
  switch (n.type) {
    case "match": return { text: `¡Tenéis una conexión con ${who}!`, href: `/chat/${n.data.conversation_id}` };
    case "message": return { text: `${who}: ${n.data.preview ?? "te ha escrito"}`, href: `/chat/${n.data.conversation_id}` };
    case "like": return { text: "Alguien te ha dado Me gusta", href: "/conexiones?tab=me-gusta" };
    case "visit": return { text: `${who} ha visitado tu perfil`, href: n.actor_id ? `/u/${n.actor_id}` : "/perfil" };
    case "subscription": return { text: n.data.text ?? "Novedades en tu suscripción", href: "/ajustes#suscripcion" };
    case "date": {
      const text = { proposed: `${who} te propone una cita`, accepted: `${who} ha aceptado tu cita`, declined: `${who} no puede ir a la cita que propusiste`, cancelled: `${who} ha cancelado vuestra cita` }[n.data.event];
      return { text: text ?? "Novedades en tus citas", href: "/encuentros?tab=citas" };
    }
    case "verification": return { text: n.data.text ?? "Actualización de tu verificación", href: "/verificacion" };
    default: return { text: n.data.text ?? "Aviso de tu cuenta", href: "/ajustes" };
  }
}

export function NotificationList({ me, initial }: { me: string; initial: Notif[] }) {
  const supabase = useMemo(() => createClient(), []);
  const { refresh } = useAccount();
  const [list, setList] = useState(initial);
  const unread = list.filter((n) => !n.read_at).length;

  async function readAll() {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", me).is("read_at", null);
    setList((l) => l.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    refresh();
  }
  async function readOne(id: string) {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    refresh();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl">Notificaciones</h1>
        {unread > 0 && <button onClick={readAll} className="text-sm font-semibold text-rose-600">Marcar todo como leído</button>}
      </div>
      {list.length ? (
        <ul className="mt-5 space-y-2">{list.map((n) => {
          const d = describe(n);
          return (
            <li key={n.id}>
              <Link href={d.href} onClick={() => !n.read_at && readOne(n.id)} className={`card flex items-center gap-4 p-4 transition hover:bg-rose-50/40 ${n.read_at ? "opacity-70" : ""}`}>
                {n.actor ? <Avatar src={n.actor.photo} name={n.actor.name} size={46} /> : <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-rose-50"><HeartLogo size={24} /></span>}
                <div className="min-w-0 flex-1"><p className={`text-sm ${n.read_at ? "" : "font-semibold"}`}>{d.text}</p><p suppressHydrationWarning className="text-xs text-ink/45">{timeAgo(n.created_at)}</p></div>
                {!n.read_at && <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-label="No leída" />}
              </Link>
            </li>
          );
        })}</ul>
      ) : (
        <div className="card mt-6 flex flex-col items-center p-10 text-center"><HeartLogo size={48} /><p className="mt-4 text-sm text-ink/60">No tienes notificaciones todavía.</p></div>
      )}
    </div>
  );
}
