import { requireUser } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { DiscoverDeck } from "./DiscoverDeck";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Descubrir" };

export default async function Page() {
  const { supabase, user } = await requireUser("/descubrir");
  const { data: me } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  const urls = await signPaths(supabase, [me?.main_photo_path]);
  return <DiscoverDeck me={me!} myPhoto={me?.main_photo_path ? urls[me.main_photo_path] : undefined} />;
}
