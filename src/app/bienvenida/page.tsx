import { requireUser } from "@/lib/supabase/server";
import { Onboarding } from "./Onboarding";
import { CreateProfile } from "./CreateProfile";

export const metadata = { title: "Completa tu perfil" };

export default async function Page() {
  const { supabase, user } = await requireUser("/bienvenida");
  const { data: profile } = await supabase.from("profiles").select("display_name, bio, interests").eq("id", user.id).maybeSingle();
  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      {profile ? <Onboarding me={user.id} name={profile.display_name} /> : <CreateProfile />}
    </div>
  );
}
