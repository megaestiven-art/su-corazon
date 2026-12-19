"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { clientIp, loginBlockedFor, recordLogin } from "@/lib/rate-limit";
import { cities } from "@/config/site";

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> } | undefined;

async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

function isAdult(date: string) {
  const d = new Date(date + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return false;
  const limit = new Date();
  limit.setUTCFullYear(limit.getUTCFullYear() - 18);
  return d <= limit && d.getUTCFullYear() > 1900;
}

const signUpSchema = z
  .object({
    display_name: z.string().trim().min(2, "El nombre debe tener al menos 2 letras").max(40),
    birthdate: z.string().refine(isAdult, "Debes ser mayor de 18 años para registrarte"),
    email: z.email("Correo no válido").max(200),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").regex(/[A-Za-z]/, "Incluye al menos una letra").regex(/\d/, "Incluye al menos un número"),
    password2: z.string(),
    city: z.string().refine((c) => cities.some((x) => x.name === c), "Elige una ciudad de la lista"),
    gender: z.enum(["woman", "man", "nonbinary", "other", ""]).optional(),
    seeking: z.array(z.enum(["woman", "man", "nonbinary", "other"])).default([]),
    relationship_goal: z.enum(["serious", "casual", "friendship", "unsure"]).default("unsure"),
    terms: z.literal("on", { message: "Debes aceptar los términos y la política de privacidad" }),
    adult: z.literal("on", { message: "Debes confirmar que eres mayor de 18 años" }),
  })
  .refine((d) => d.password === d.password2, { message: "Las contraseñas no coinciden", path: ["password2"] });

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(fd);
  const parsed = signUpSchema.safeParse({ ...raw, seeking: fd.getAll("seeking") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const city = cities.find((c) => c.name === d.city)!;
  const supabase = await createClient();
  const { data: created, error } = await supabase.auth.signUp({
    email: d.email.toLowerCase(),
    password: d.password,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=/bienvenida`,
      data: {
        display_name: d.display_name, birthdate: d.birthdate, city: city.name, city_lat: city.lat, city_lon: city.lon,
        gender: d.gender ?? "", seeking: d.seeking, relationship_goal: d.relationship_goal,
      },
    },
  });
  if (error) {
    if (/18/.test(error.message) || /Database error/i.test(error.message)) return { error: "No hemos podido crear la cuenta. Revisa los datos (la plataforma es solo para mayores de 18)." };
    if (/rate limit/i.test(error.message)) return { error: "Demasiados intentos. Espera unos minutos." };
    if (/password/i.test(error.message)) return { error: "La contraseña no cumple los requisitos de seguridad." };
    if (/not authorized|email_address_not_authorized/i.test(error.message + (error.code ?? ""))) return { error: "Ahora mismo no podemos enviar el correo de confirmación a esta dirección. Inténtalo más tarde." };
    if (/sending|smtp/i.test(error.message)) return { error: "No hemos podido enviar el correo de confirmación. Inténtalo más tarde." };
    if (/invalid/i.test(error.message)) return { error: "Ese correo no parece válido. Revísalo." };
    console.error("signUp:", error.code, error.message);
    return { error: `No hemos podido crear la cuenta. Inténtalo de nuevo. (${error.code ?? "error"})` };
  }
  // Si la confirmación por correo está desactivada en Supabase, ya hay sesión: entra directamente.
  if (created?.session) redirect("/bienvenida");
  // Mismo mensaje exista o no el correo, para no revelar qué cuentas existen.
  redirect(`/registro/revisa-tu-correo?email=${encodeURIComponent(d.email)}`);
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const next = String(fd.get("next") ?? "/inicio");
  if (!email || !password) return { error: "Escribe tu correo y contraseña", fields: { email } };
  const ip = await clientIp();
  const wait = await loginBlockedFor(email, ip);
  if (wait) return { error: `Demasiados intentos fallidos. Vuelve a intentarlo en ${wait} minutos.`, fields: { email } };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  await recordLogin(email, ip, !error);
  if (error) {
    if (/not confirmed/i.test(error.message)) return { error: "Confirma tu correo antes de entrar. Revisa tu bandeja de entrada.", fields: { email } };
    return { error: "Correo o contraseña incorrectos", fields: { email } };
  }
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/inicio");
}

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { error: "Correo no válido" };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback?next=/restablecer` });
  return { ok: "Si existe una cuenta con ese correo, te hemos enviado un enlace para restablecer la contraseña." };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const p = String(fd.get("password") ?? "");
  if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) return { error: "Mínimo 8 caracteres, con letras y números" };
  if (p !== fd.get("password2")) return { error: "Las contraseñas no coinciden" };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "El enlace ha caducado. Solicita uno nuevo." };
  const { error } = await supabase.auth.updateUser({ password: p });
  if (error) return { error: /different/i.test(error.message) ? "La nueva contraseña debe ser distinta de la anterior" : "No se pudo cambiar la contraseña" };
  redirect("/inicio?pw=ok");
}

export async function resendConfirmation(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const supabase = await createClient();
  await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${await origin()}/auth/callback?next=/bienvenida` } });
  return { ok: "Si la cuenta está pendiente de confirmar, te hemos reenviado el correo." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
