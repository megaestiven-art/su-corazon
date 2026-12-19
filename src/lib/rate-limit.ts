import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "./supabase/admin";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

const WINDOW_MIN = 15;
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;

/** Devuelve minutos de espera si se superan los intentos fallidos recientes; null si puede intentarlo. */
export async function loginBlockedFor(email: string, ip: string): Promise<number | null> {
  try {
    return await checkBlocked(email, ip);
  } catch (e) {
    // Sin clave de servidor no podemos contar intentos: dejamos entrar en vez de romper el inicio de sesión.
    console.error("rate-limit:", (e as Error).message);
    return null;
  }
}

async function checkBlocked(email: string, ip: string): Promise<number | null> {
  const db = createAdminClient();
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const [{ count: byEmail }, { count: byIp }] = await Promise.all([
    db.from("login_attempts").select("id", { count: "exact", head: true }).eq("email", email).eq("success", false).gte("created_at", since),
    db.from("login_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).eq("success", false).gte("created_at", since),
  ]);
  if ((byEmail ?? 0) >= MAX_PER_EMAIL || (byIp ?? 0) >= MAX_PER_IP) return WINDOW_MIN;
  return null;
}

export async function recordLogin(email: string, ip: string, success: boolean) {
  try {
    await createAdminClient().from("login_attempts").insert({ email, ip, success });
  } catch (e) {
    console.error("rate-limit:", (e as Error).message);
  }
}
