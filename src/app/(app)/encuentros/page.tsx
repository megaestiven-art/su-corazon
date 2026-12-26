import { requireUser } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { Encounters } from "./Encounters";
import type { Conversation } from "@/lib/types";

export const metadata = { title: "Encuentros" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const { supabase, user } = await requireUser("/encuentros");
  const [{ data: me }, { data: convs }] = await Promise.all([
    supabase.from("profiles").select("age_min, age_max, main_photo_path").eq("id", user.id).single(),
    supabase.rpc("my_conversations"),
  ]);
  const urls = await signPaths(supabase, [me?.main_photo_path]);
  const people = ((convs ?? []) as Conversation[]).map((c) => ({ conversationId: c.conversation_id, name: c.other_name }));
  return (
    <Encounters
      initialTab={tab === "citas" ? "citas" : "personas"} connections={people}
      ageMin={me?.age_min ?? 18} ageMax={me?.age_max ?? 100} myPhoto={me?.main_photo_path ? urls[me.main_photo_path] : undefined}
    />
  );
}
