import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { saveSettings } from "../actions";

export default async function Page() {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const s = await getSettings(createAdminClient());
  const num = (name: string, label: string, v: number) => <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} type="number" defaultValue={v} className="input" /></div>;
  return (
    <form action={saveSettings} className="space-y-5">
      <h1 className="font-display text-3xl">Planes, precios y límites</h1>
      <section className="card grid gap-4 p-6 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Precios mensuales (€)</h2>
        <div><label className="label" htmlFor="pp">Premium</label><input id="pp" name="premium_price" defaultValue={(s.prices.premium.amount / 100).toFixed(2)} className="input" inputMode="decimal" /></div>
        <div><label className="label" htmlFor="vp">VIP</label><input id="vp" name="vip_price" defaultValue={(s.prices.vip.amount / 100).toFixed(2)} className="input" inputMode="decimal" /></div>
        <p className="text-xs text-ink/50 sm:col-span-2">Se usan al crear el pago si no hay <code>STRIPE_PRICE_PREMIUM</code>/<code>STRIPE_PRICE_VIP</code> configurados. Si usas precios de Stripe, cámbialos también allí. No afecta a suscripciones ya existentes.</p>
      </section>
      <section className="card grid gap-4 p-6 sm:grid-cols-3">
        <h2 className="font-semibold sm:col-span-3">Me gusta cada 24 horas</h2>
        {num("free_daily_likes", "Gratis", s.freeDailyLikes)}{num("premium_daily_likes", "Premium", s.premiumDailyLikes)}{num("vip_daily_likes", "VIP", s.vipDailyLikes)}
        <h2 className="font-semibold sm:col-span-3">Destacados al mes</h2>
        {num("premium_monthly_boosts", "Premium", s.premiumBoosts)}{num("vip_monthly_boosts", "VIP", s.vipBoosts)}{num("max_photos", "Máximo de fotos por perfil", s.maxPhotos)}
      </section>
      <section className="card space-y-3 p-6">
        <h2 className="font-semibold">Moderación y demo</h2>
        <label className="label" htmlFor="pm">Moderación de fotos</label>
        <select id="pm" name="photo_moderation" defaultValue={s.photoModeration} className="input max-w-md"><option value="post">Después: visibles al subirlas, revisables</option><option value="pre">Antes: no se muestran hasta aprobarlas</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="show_demo_profiles" defaultChecked={s.showDemo} className="accent-rose-600" />Mostrar perfiles de demostración en Descubrir (desactívalo en producción)</label>
      </section>
      <button className="btn btn-primary">Guardar configuración</button>
    </form>
  );
}
