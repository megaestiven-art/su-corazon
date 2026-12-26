import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, stripeConfigured } from "@/lib/stripe";

// Borrado definitivo de cuenta: cancela la suscripción, borra fotos y elimina el usuario
// (los datos relacionados se eliminan en cascada en la base de datos).
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { confirm, password } = (await req.json().catch(() => ({}))) as { confirm?: string; password?: string };
  if (confirm !== "ELIMINAR") return NextResponse.json({ error: "Escribe ELIMINAR para confirmar" }, { status: 400 });
  // reautenticación: pide la contraseña de nuevo
  if (!u.user.email && !u.user.phone) return NextResponse.json({ error: "Escríbenos desde la página de contacto para eliminar tu cuenta" }, { status: 400 });
  const check = await supabase.auth.signInWithPassword(
    u.user.email ? { email: u.user.email, password: password ?? "" } : { phone: `+${u.user.phone!.replace(/^\+/, "")}`, password: password ?? "" });
  if (check.error) return NextResponse.json({ error: u.user.user_metadata?.has_password ? "Contraseña incorrecta" : "Contraseña incorrecta. Si entras con código, crea antes una contraseña en Ajustes → Editar contraseña." }, { status: 403 });

  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); } catch (e) {
    console.error("eliminar cuenta:", (e as Error).message);
    return NextResponse.json({ error: "Ahora mismo no podemos eliminar la cuenta. Inténtalo más tarde." }, { status: 503 });
  }
  const uid = u.user.id;
  if (stripeConfigured()) {
    const { data: subs } = await admin.from("subscriptions").select("stripe_subscription_id, status").eq("user_id", uid);
    for (const s of subs ?? []) if (!["canceled", "incomplete_expired"].includes(s.status)) {
      try { await getStripe().subscriptions.cancel(s.stripe_subscription_id); } catch { /* se registra en Stripe */ }
    }
  }
  // imágenes de los chats en los que participaba
  const { data: ms } = await admin.from("matches").select("id, conversations(id)").or(`user_a.eq.${uid},user_b.eq.${uid}`);
  for (const m of ms ?? []) for (const c of ([] as { id: string }[]).concat((m.conversations as unknown as { id: string } | { id: string }[] | null) ?? [])) {
    const { data: files } = await admin.storage.from("chat-images").list(c.id, { limit: 1000 });
    if (files?.length) await admin.storage.from("chat-images").remove(files.map((f) => `${c.id}/${f.name}`));
  }
  for (const bucket of ["profile-photos", "verification"]) {
    const { data: files } = await admin.storage.from(bucket).list(uid, { limit: 1000 });
    if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${uid}/${f.name}`));
  }
  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return NextResponse.json({ error: "No se pudo eliminar la cuenta. Contacta con soporte." }, { status: 500 });
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
