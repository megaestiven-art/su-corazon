import { requireUser } from "@/lib/supabase/server";
import { Unlocks } from "./Unlocks";

export const metadata = { title: "Quieren conocerte" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { supabase } = await requireUser("/quieren-conocerte");
  const [{ data: adm }, { data: mys }, { data: cost }] = await Promise.all([
    supabase.rpc("my_admirers"), supabase.rpc("mystery_profiles"),
    supabase.from("app_settings").select("value").eq("key", "rose_mystery_cost").maybeSingle(),
  ]);
  return <Unlocks admirers={adm} mystery={mys ?? []} mysteryCost={Number(cost?.value ?? 30)} />;
}
