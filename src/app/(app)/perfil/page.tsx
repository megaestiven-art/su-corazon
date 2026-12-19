import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { ageFrom } from "@/config/site";
import { ProfileEditor } from "./ProfileEditor";
import { ProfileGallery } from "@/components/app/ProfileGallery";
import { IconSettings, IconShield } from "@/components/app/Icons";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Mi perfil" };

export default async function Page() {
  const { supabase, user } = await requireUser("/perfil");
  const { data: p } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  const { data: verif } = await supabase.from("verification_requests").select("status").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!p) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">{p.display_name}, {ageFrom(p.birthdate)}</h1>
          <p className="text-sm text-ink/60">{p.city}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/u/${p.id}`} className="btn btn-ghost !py-2 text-sm">Ver como lo ven otros</Link>
          <Link href="/ajustes" className="btn btn-ghost !py-2 text-sm"><IconSettings size={18} />Ajustes</Link>
        </div>
      </div>

      <section className="card flex flex-wrap items-center gap-3 p-5 text-sm">
        <span className="font-semibold">Verificación:</span>
        <span className="chip !bg-emerald-50 !text-emerald-700">✓ Correo</span>
        <span className={`chip ${p.phone_verified ? "!bg-emerald-50 !text-emerald-700" : "!bg-ink/5 !text-ink/50"}`}>{p.phone_verified ? "✓" : "○"} Teléfono</span>
        <span className={`chip ${p.photo_verified ? "!bg-sky-50 !text-sky-700" : "!bg-ink/5 !text-ink/50"}`}><IconShield size={13} />{p.photo_verified ? "Fotos verificadas" : verif?.status === "pending" ? "Fotos en revisión" : "Fotos sin verificar"}</span>
        {!p.photo_verified && verif?.status !== "pending" && <Link href="/verificacion" className="ml-auto font-semibold text-rose-600">Verificar mis fotos →</Link>}
        {!p.phone_verified && <Link href="/ajustes#telefono" className="font-semibold text-rose-600">Verificar teléfono →</Link>}
      </section>

      <section className="card p-6">
        <h2 className="mb-4 text-lg font-semibold">Portada y galería</h2>
        <ProfileGallery me={user.id} />
      </section>

      <ProfileEditor profile={p} />
    </div>
  );
}
