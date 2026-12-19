import { requireUser } from "@/lib/supabase/server";
import { Rositas, type RoseData, type Challenge } from "./Rositas";

export const metadata = { title: "Rositas" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { supabase } = await requireUser("/rositas");
  const [{ data }, { data: ch }, { data: costs }] = await Promise.all([
    supabase.rpc("my_roses"), supabase.rpc("my_challenges"),
    supabase.from("app_settings").select("key, value").in("key", ["rose_mystery_cost", "rose_admirer_cost"]),
  ]);
  const cost = Object.fromEntries((costs ?? []).map((c) => [c.key, Number(c.value)]));
  // Vídeos recompensados: solo se activan con un proveedor real configurado en el servidor
  const videosEnabled = !!process.env.REWARDED_ADS_SECRET && !!process.env.NEXT_PUBLIC_REWARDED_ADS_UNIT;
  return <Rositas initial={data as RoseData} challenges={(ch ?? []) as Challenge[]} videosEnabled={videosEnabled}
    costs={{ mystery: cost.rose_mystery_cost ?? 30, admirer: cost.rose_admirer_cost ?? 20 }} />;
}
