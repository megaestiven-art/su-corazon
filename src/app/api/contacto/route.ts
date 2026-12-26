import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  name: z.string().trim().min(2).max(80), email: z.email().max(200), subject: z.string().trim().min(2).max(120), body: z.string().trim().min(10).max(3000), website: z.string().max(0).optional(),
});

export async function POST(req: NextRequest) {
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Revisa los campos del formulario" }, { status: 400 });
  let db: ReturnType<typeof createAdminClient>;
  try { db = createAdminClient(); } catch (e) {
    console.error("contacto:", (e as Error).message);
    return NextResponse.json({ error: "El formulario no está disponible ahora mismo. Inténtalo más tarde." }, { status: 503 });
  }
  // límite anti-spam: 3 mensajes por correo y hora
  const { count } = await db.from("contact_messages").select("id", { count: "exact", head: true }).eq("email", p.data.email).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 3) return NextResponse.json({ error: "Has enviado varios mensajes seguidos. Inténtalo más tarde." }, { status: 429 });
  const { website: _w, ...row } = p.data;
  void _w;
  const { error } = await db.from("contact_messages").insert(row);
  if (error) return NextResponse.json({ error: "No se pudo enviar" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
