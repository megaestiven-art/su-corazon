import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Prices = { premium: { amount: number; currency: string }; vip: { amount: number; currency: string } };

/** Valores por defecto si la base de datos no responde. */
export function defaultSettings() { return fromMap({}); }

export async function getSettings(supabase: SupabaseClient) {
  const { data } = await supabase.from("app_settings").select("key, value");
  return fromMap(Object.fromEntries((data ?? []).map((r) => [r.key, r.value])));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromMap(map: Record<string, any>) {
  return {
    prices: (map.prices ?? { premium: { amount: 999, currency: "eur" }, vip: { amount: 1999, currency: "eur" } }) as Prices,
    freeDailyLikes: Number(map.free_daily_likes ?? 25),
    premiumDailyLikes: Number(map.premium_daily_likes ?? 250),
    vipDailyLikes: Number(map.vip_daily_likes ?? 1000),
    premiumBoosts: Number(map.premium_monthly_boosts ?? 1),
    vipBoosts: Number(map.vip_monthly_boosts ?? 5),
    maxPhotos: Number(map.max_photos ?? 30),
    photoModeration: String(map.photo_moderation ?? "post"),
    showDemo: Boolean(map.show_demo_profiles ?? true),
  };
}
