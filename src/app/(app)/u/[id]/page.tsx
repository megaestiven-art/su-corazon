import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { ProfileView, type PublicProfile } from "./ProfileView";

export const metadata = { title: "Perfil" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user } = await requireUser(`/u/${id}`);
  const { data, error } = await supabase.rpc("view_profile", { target: id });
  if (error || !data) notFound();
  const p = data as PublicProfile;
  const urls = await signPaths(supabase, p.photos);
  return <ProfileView me={user.id} p={p} photos={p.photos.map((x) => urls[x]).filter(Boolean)} />;
}
