"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Toda acción: 1) comprueba que quien llama es administrador (sesión validada en el servidor),
// 2) ejecuta con la clave de servicio, 3) deja constancia en admin_audit_log.
async function ctx() {
  const { user } = await requireAdmin();
  const db = createAdminClient();
  const log = (action: string, target: string | null, details: Record<string, unknown> = {}) =>
    db.from("admin_audit_log").insert({ admin_id: user.id, action, target_user_id: target, details });
  return { db, log, adminId: user.id };
}
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function suspendUser(fd: FormData) {
  const { db, log } = await ctx();
  const id = s(fd, "id"), reason = s(fd, "reason").slice(0, 300) || "Incumplimiento de las normas";
  await db.from("profiles").update({ is_suspended: true, suspended_reason: reason }).eq("id", id);
  await db.auth.admin.signOut(id).catch(() => {});
  await log("suspend_user", id, { reason });
  revalidatePath("/admin", "layout");
}

export async function unsuspendUser(fd: FormData) {
  const { db, log } = await ctx();
  const id = s(fd, "id");
  await db.from("profiles").update({ is_suspended: false, suspended_reason: null }).eq("id", id);
  await db.from("notifications").insert({ user_id: id, type: "account", data: { text: "Tu cuenta ha sido reactivada." } });
  await log("unsuspend_user", id);
  revalidatePath("/admin", "layout");
}

export async function setPhotoVerified(fd: FormData) {
  const { db, log } = await ctx();
  const id = s(fd, "id"), v = s(fd, "value") === "true";
  await db.from("profiles").update({ photo_verified: v }).eq("id", id);
  await log(v ? "verify_photos" : "unverify_photos", id);
  revalidatePath("/admin", "layout");
}

export async function deleteUser(fd: FormData) {
  const { db, log } = await ctx();
  const id = s(fd, "id");
  if (s(fd, "confirm") !== "BORRAR") return;
  for (const bucket of ["profile-photos", "verification"]) {
    const { data } = await db.storage.from(bucket).list(id, { limit: 1000 });
    if (data?.length) await db.storage.from(bucket).remove(data.map((f) => `${id}/${f.name}`));
  }
  await log("delete_user", id);
  await db.auth.admin.deleteUser(id);
  redirect("/admin/usuarios");
}

export async function resolveReport(fd: FormData) {
  const { db, log, adminId } = await ctx();
  const id = s(fd, "id"), note = s(fd, "note").slice(0, 500);
  const status = s(fd, "status") as "resolved" | "dismissed" | "reviewing";
  if (!["resolved", "dismissed", "reviewing"].includes(status)) throw new Error("Estado no válido");
  const { data: r } = await db.from("reports").update({ status, resolution_note: note || null, resolved_by: adminId, resolved_at: status === "reviewing" ? null : new Date().toISOString() }).eq("id", id).select("target_user_id").single();
  await log(`report_${status}`, r?.target_user_id ?? null, { report_id: id, note });
  if (s(fd, "suspend") === "on" && r) {
    await db.from("profiles").update({ is_suspended: true, suspended_reason: note || "Denuncia confirmada" }).eq("id", r.target_user_id);
    await db.auth.admin.signOut(r.target_user_id).catch(() => {});
    await log("suspend_user", r.target_user_id, { reason: note, report_id: id });
  }
  revalidatePath("/admin", "layout");
}

export async function moderatePhoto(fd: FormData) {
  const { db, log, adminId } = await ctx();
  const id = s(fd, "id"), status = s(fd, "status") as "approved" | "rejected";
  if (status !== "approved" && status !== "rejected") throw new Error("Estado no válido");
  const { data: ph } = await db.from("profile_photos").update({ status, moderated_by: adminId, moderated_at: new Date().toISOString(), ...(status === "rejected" ? { is_main: false } : {}) }).eq("id", id).select("user_id, path").single();
  if (ph && status === "rejected") {
    // la siguiente foto aprobada pasa a ser la principal
    const { data: next } = await db.from("profile_photos").select("id").eq("user_id", ph.user_id).eq("status", "approved").order("position").limit(1);
    if (next?.[0]) await db.from("profile_photos").update({ is_main: true }).eq("id", next[0].id);
    await db.from("notifications").insert({ user_id: ph.user_id, type: "account", data: { text: "Una de tus fotos no cumple las normas de comunidad y se ha ocultado." } });
  }
  await log(`photo_${status}`, ph?.user_id ?? null, { photo_id: id });
  revalidatePath("/admin/fotos");
}

export async function reviewVerification(fd: FormData) {
  const { db, log, adminId } = await ctx();
  const id = s(fd, "id"), decision = s(fd, "decision");
  if (decision !== "approve" && decision !== "reject") throw new Error("Decisión no válida");
  const ok = decision === "approve";
  const { data: v } = await db.from("verification_requests").update({ status: ok ? "approved" : "rejected", reviewed_by: adminId, reviewed_at: new Date().toISOString() }).eq("id", id).select("user_id, selfie_path").single();
  if (v) {
    if (ok) await db.from("profiles").update({ photo_verified: true }).eq("id", v.user_id);
    await db.from("notifications").insert({ user_id: v.user_id, type: "verification", data: { text: ok ? "¡Tus fotos están verificadas! Ya luces la insignia." : "No hemos podido verificar tus fotos. Puedes intentarlo de nuevo." } });
    await db.storage.from("verification").remove([v.selfie_path]); // el selfie no se conserva tras revisarlo
    await log(ok ? "verification_approved" : "verification_rejected", v.user_id);
  }
  revalidatePath("/admin/verificaciones");
}

export async function saveSettings(fd: FormData) {
  const { db, log } = await ctx();
  const int = (k: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(s(fd, k)) || 0)));
  const euros = (k: string) => Math.max(50, Math.round(parseFloat(s(fd, k).replace(",", ".")) * 100) || 0);
  const values: Record<string, unknown> = {
    free_daily_likes: int("free_daily_likes", 1, 10000),
    premium_daily_likes: int("premium_daily_likes", 1, 10000),
    vip_daily_likes: int("vip_daily_likes", 1, 100000),
    premium_monthly_boosts: int("premium_monthly_boosts", 0, 100),
    vip_monthly_boosts: int("vip_monthly_boosts", 0, 100),
    max_photos: int("max_photos", 1, 30),
    photo_moderation: s(fd, "photo_moderation") === "pre" ? "pre" : "post",
    show_demo_profiles: s(fd, "show_demo_profiles") === "on",
    prices: { premium: { amount: euros("premium_price"), currency: "eur" }, vip: { amount: euros("vip_price"), currency: "eur" } },
  };
  for (const [key, value] of Object.entries(values)) await db.from("app_settings").upsert({ key, value, updated_at: new Date().toISOString() });
  await log("update_settings", null, values);
  revalidatePath("/admin/ajustes");
}

export async function markContactHandled(fd: FormData) {
  const { db, log } = await ctx();
  await db.from("contact_messages").update({ handled: true }).eq("id", s(fd, "id"));
  await log("contact_handled", null, { id: s(fd, "id") });
  revalidatePath("/admin/mensajes");
}
