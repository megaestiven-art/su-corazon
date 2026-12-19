import { requireUser } from "@/lib/supabase/server";
import { Verification } from "./Verification";

export const metadata = { title: "Verificar mis fotos" };
export const dynamic = "force-dynamic";

const gestures = [
  "Haz el signo de la victoria (✌) junto a tu cara",
  "Tócate la oreja izquierda con la mano derecha",
  "Muestra tres dedos junto a tu mejilla",
  "Pon el pulgar hacia arriba a la altura de tu barbilla",
  "Señala hacia el techo con el dedo índice",
];

export default async function Page() {
  const { supabase, user } = await requireUser("/verificacion");
  const [{ data: p }, { data: last }] = await Promise.all([
    supabase.from("profiles").select("photo_verified, main_photo_path").eq("id", user.id).single(),
    supabase.from("verification_requests").select("status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const gesture = gestures[Math.floor(Math.random() * gestures.length)];
  return <Verification me={user.id} verified={!!p?.photo_verified} hasPhoto={!!p?.main_photo_path} lastStatus={last?.status ?? null} gesture={gesture} />;
}
