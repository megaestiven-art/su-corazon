import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/supabase/server";
import { AccountProvider } from "@/components/app/AccountProvider";
import { AppNav } from "@/components/app/AppNav";
import { HeartLogo } from "@/components/HeartLogo";
import { signOut } from "@/app/(auth)/actions";
import type { AccountSummary } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("id, is_suspended, suspended_reason, main_photo_path").eq("id", user.id).maybeSingle();
  const skip = (await cookies()).get("sc_onb_skip")?.value === "1";
  if (!profile || (!profile.main_photo_path && !skip)) redirect("/bienvenida");
  if (profile.is_suspended) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="card max-w-md p-8 text-center">
          <div className="mx-auto w-fit"><HeartLogo size={48} /></div>
          <h1 className="mt-4 font-display text-3xl">Cuenta suspendida</h1>
          <p className="mt-3 text-sm text-ink/70">Tu cuenta está suspendida por incumplir las normas de comunidad{profile.suspended_reason ? `: ${profile.suspended_reason}` : "."}</p>
          <p className="mt-2 text-sm text-ink/70">Si crees que es un error, escríbenos desde la página de contacto.</p>
          <form action={signOut} className="mt-6"><button className="btn btn-dark">Cerrar sesión</button></form>
        </div>
      </div>
    );
  }
  const { data: summary } = await supabase.rpc("my_account_summary");
  return (
    <AccountProvider me={user.id} initial={summary as AccountSummary}>
      <AppNav />
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:pb-12 md:pt-8 fade-in">{children}</main>
    </AccountProvider>
  );
}
