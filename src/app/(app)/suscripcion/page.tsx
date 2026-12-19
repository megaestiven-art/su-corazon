import { requireUser } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { PricingCards } from "@/components/PricingCards";
import { stripeConfigured } from "@/lib/stripe";
import { Alert } from "@/components/ui/FormBits";
import type { AccountSummary } from "@/lib/types";

export const metadata = { title: "Premium y VIP" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { estado } = await searchParams;
  const { supabase } = await requireUser("/suscripcion");
  const s = await getSettings(supabase);
  const { data } = await supabase.rpc("my_account_summary");
  const summary = data as AccountSummary;
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="font-display text-4xl">Más conexiones, menos esperas</h1>
        <p className="mt-2 text-ink/60">Cancela cuando quieras. Pago seguro con Stripe.</p>
      </div>
      {estado === "procesando" && <Alert kind="info">Estamos confirmando tu pago con Stripe. Tu plan se activará en cuanto lo recibamos (normalmente en segundos). Recarga la página en un momento.</Alert>}
      {estado === "cancelado" && <Alert kind="info">Has cancelado el pago. No se ha cobrado nada.</Alert>}
      {!stripeConfigured() && <Alert kind="info">Modo de configuración: los pagos todavía no están conectados en este servidor. Consulta el README para añadir las claves de Stripe.</Alert>}
      <PricingCards prices={s.prices} likes={{ free: s.freeDailyLikes, premium: s.premiumDailyLikes, vip: s.vipDailyLikes }} current={summary?.plan} loggedIn />
      <p className="text-center text-xs text-ink/45">Los precios incluyen IVA cuando corresponda. La suscripción se renueva cada mes hasta que la canceles desde Ajustes.</p>
    </div>
  );
}
