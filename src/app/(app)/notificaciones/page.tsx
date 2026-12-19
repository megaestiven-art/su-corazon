import { requireUser } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { NotificationList, type Notif } from "./NotificationList";

export const metadata = { title: "Notificaciones" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { supabase, user } = await requireUser("/notificaciones");
  const { data } = await supabase.from("notifications").select("id, type, actor_id, data, read_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  const list = (data ?? []) as Omit<Notif, "actor">[];
  // datos del actor (solo cuando la notificación lo incluye: match, mensaje, visita)
  const actorIds = [...new Set(list.map((n) => n.actor_id).filter(Boolean))] as string[];
  const actors: Record<string, { name: string; photo?: string }> = {};
  for (const id of actorIds) {
    const { data: p } = await supabase.rpc("view_profile", { target: id }).then((r) => r, () => ({ data: null }));
    if (p) actors[id] = { name: p.display_name, photo: p.photos?.[0] };
  }
  const urls = await signPaths(supabase, Object.values(actors).map((a) => a.photo));
  const full: Notif[] = list.map((n) => ({ ...n, actor: n.actor_id && actors[n.actor_id] ? { name: actors[n.actor_id].name, photo: actors[n.actor_id].photo ? urls[actors[n.actor_id].photo!] : undefined } : null }));
  return <NotificationList me={user.id} initial={full} />;
}
