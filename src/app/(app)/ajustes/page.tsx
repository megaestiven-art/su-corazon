import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { signOut } from "@/app/(auth)/actions";
import { PortalButton } from "@/components/app/CheckoutButton";
import { AccountForms, PhoneVerify, PrivacyToggles, DeleteAccount, BlockedList } from "./Forms";
import type { AccountSummary, Profile } from "@/lib/types";

export const metadata = { title: "Ajustes" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { supabase, user } = await requireUser("/ajustes");
  const [{ data: p }, { data: sum }, { data: blocks }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single<Profile>(),
    supabase.rpc("my_account_summary"),
    supabase.from("blocks").select("blocked_id, created_at").eq("blocker_id", user.id),
  ]);
  const summary = sum as AccountSummary;
  // nombres de las personas que TÚ has bloqueado (solo nombre, consulta del servidor)
  const ids = (blocks ?? []).map((b) => b.blocked_id);
  let names: { id: string; display_name: string }[] = [];
  if (ids.length) {
    try { names = (await createAdminClient().from("profiles").select("id, display_name").in("id", ids)).data ?? []; }
    catch (e) { console.error("ajustes:", (e as Error).message); } // sin clave de servidor se muestra «Usuario»
  }
  const sub = summary?.subscription;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-3xl">Ajustes</h1>

      <section id="suscripcion" className="card p-6">
        <h2 className="text-lg font-semibold">Suscripción</h2>
        <p className="mt-2 text-sm text-ink/70">Plan actual: <b>{summary.plan === "free" ? "Gratis" : summary.plan.toUpperCase()}</b>
          {sub && sub.status !== "canceled" && <> · estado: {sub.status}{sub.current_period_end && <> · {sub.cancel_at_period_end ? "finaliza" : "se renueva"} el {new Date(sub.current_period_end).toLocaleDateString("es-ES")}</>}</>}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {summary.plan === "free" ? <Link href="/suscripcion" className="btn btn-primary">Mejorar a Premium</Link> : <PortalButton />}
        </div>
        <p className="mt-3 text-xs text-ink/45">Puedes cancelar en cualquier momento desde el portal de pagos; mantendrás las ventajas hasta el final del periodo pagado.</p>
      </section>

      <AccountForms email={user.email ?? ""} />
      <PhoneVerify verified={p!.phone_verified} phone={user.phone ?? ""} />
      <PrivacyToggles me={user.id} visits={p!.show_profile_visits} hidden={p!.hide_from_discovery} invisible={p!.invisible_mode} />
      <BlockedList me={user.id} list={(blocks ?? []).map((b) => ({ id: b.blocked_id, name: names.find((n) => n.id === b.blocked_id)?.display_name ?? "Usuario", at: b.created_at }))} />

      <section className="card p-6">
        <h2 className="text-lg font-semibold">Sesión</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/restablecer" className="btn btn-ghost">Editar contraseña</Link>
          <form action={signOut}><button className="btn btn-dark">Cerrar sesión</button></form>
        </div>
      </section>
      <DeleteAccount />
      <p className="pb-4 text-center text-xs text-ink/40"><Link href="/legal/privacidad" className="underline">Privacidad</Link> · <Link href="/legal/terminos" className="underline">Términos</Link> · <Link href="/legal/normas-comunidad" className="underline">Normas</Link> · <Link href="/contacto" className="underline">Contacto</Link></p>
    </div>
  );
}
