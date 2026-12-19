import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { PricingCards } from "@/components/PricingCards";
import { PageHero } from "@/components/Prose";

export const metadata = { title: "Precios", description: "Planes Gratis, Premium y VIP. Cancela cuando quieras." };
export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const [{ data: u }, s] = await Promise.all([supabase.auth.getUser(), getSettings(supabase)]);
  let current;
  if (u.user) current = (await supabase.rpc("my_account_summary")).data?.plan;
  return (
    <>
      <PageHero title="Planes sencillos, sin sorpresas" intro="Empieza gratis. Mejora cuando quieras más visibilidad y funciones. Cancela en cualquier momento." />
      <div className="mx-auto max-w-5xl px-4 py-10"><PricingCards prices={s.prices} likes={{ free: s.freeDailyLikes, premium: s.premiumDailyLikes, vip: s.vipDailyLikes }} current={current} loggedIn={!!u.user} /></div>
      <p className="px-4 text-center text-xs text-ink/50">Pago seguro procesado por Stripe. No guardamos los datos de tu tarjeta.</p>
    </>
  );
}
