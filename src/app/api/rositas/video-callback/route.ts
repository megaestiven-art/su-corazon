import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Callback servidor-a-servidor del proveedor de anuncios recompensados (SSV: verificación en servidor).
// El proveedor llama a esta URL SOLO cuando el vídeo se ha visto completo, firmando la petición.
// Aquí se verifica la firma HMAC-SHA256 con REWARDED_ADS_SECRET y se acredita una sola vez por transacción.
// Formato esperado (ajústalo al de tu proveedor): ?user_id=...&transaction_id=...&signature=hex(hmac(user_id:transaction_id))
export async function GET(req: Request) {
  const secret = process.env.REWARDED_ADS_SECRET;
  if (!secret) return NextResponse.json({ error: "Vídeos recompensados no configurados" }, { status: 503 });
  const u = new URL(req.url);
  const userId = u.searchParams.get("user_id") ?? "";
  const tx = u.searchParams.get("transaction_id") ?? "";
  const sig = u.searchParams.get("signature") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(userId) || !/^[\w-]{6,128}$/.test(tx) || !/^[0-9a-f]{64}$/.test(sig)) return NextResponse.json({ error: "Petición no válida" }, { status: 400 });
  const expected = createHmac("sha256", secret).update(`${userId}:${tx}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(sig, "hex"))) return NextResponse.json({ error: "Firma no válida" }, { status: 401 });
  const { data, error } = await createAdminClient().rpc("grant_video_reward", { uid: userId, transaction_id: tx });
  if (error) return NextResponse.json({ error: "No se pudo acreditar" }, { status: 400 });
  return NextResponse.json({ ok: true, granted: data });
}
