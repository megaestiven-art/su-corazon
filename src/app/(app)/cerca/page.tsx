import { requireUser } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { Nearby } from "./Nearby";

export const metadata = { title: "Cerca de ti" };

export default async function Page() {
  const { supabase, user } = await requireUser("/cerca");
  const { data: me } = await supabase.from("profiles").select("city, age_min, age_max, main_photo_path").eq("id", user.id).single();
  const urls = await signPaths(supabase, [me?.main_photo_path]);
  return <Nearby myCity={me?.city ?? "Madrid"} ageMin={me?.age_min ?? 18} ageMax={me?.age_max ?? 100} myPhoto={me?.main_photo_path ? urls[me.main_photo_path] : undefined} />;
}
