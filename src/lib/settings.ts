import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Prices = { premium: { amount: number; currency: string }; vip: { amount: number; currency: string } };

export async function getSettings(supabase: SupabaseClient) {
  const { data } = await supabase.from("app_settings").select("key, value");
  const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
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
