"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { clientIp, loginBlockedFor, recordLogin } from "@/lib/rate-limit";
import { cities } from "@/config/site";

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> } | undefined;

/** Dirección pública de la web para los enlaces de los correos. localhost solo se usa en desarrollo. */
async function origin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(configured ?? "");
  // En Vercel nunca se acepta localhost, aunque la variable se haya copiado de .env.example.
  if (configured && !(process.env.VERCEL && isLocal)) return configured;
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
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
      emailRedirectTo: `${await origin()}/auth/callback?next=/login`,
      data: {
        display_name: d.display_name, birthdate: d.birthdate, city: city.name, city_lat: city.lat, city_lon: city.lon,
        gender: d.gender ?? "", seeking: d.seeking, relationship_goal: d.relationship_goal, has_password: true,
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

/** Registro rápido con correo y contraseña. Si «Confirm email» está desactivado en Supabase, entra al momento. */
export async function quickSignUp(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const alias = String(fd.get("alias") ?? "").trim().slice(0, 30);
  const fields = { email };
  if (!z.email().safeParse(email).success) return { error: "Ese correo no parece válido. Revísalo.", fields };
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return { error: "La contraseña necesita mínimo 8 caracteres, con letras y números.", fields };
  if (password !== fd.get("password2")) return { error: "Las contraseñas no coinciden.", fields };
  if (fd.get("adult") !== "on") return { error: "Debes confirmar que tienes 18 años o más y aceptar los términos.", fields };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=/login`, data: alias.length >= 2 ? { display_name: alias, has_password: true } : { has_password: true } },
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) return { error: "Ya existe una cuenta con ese correo. Entra desde la pestaña «Entrar».", fields };
    if (/rate limit/i.test(error.message)) return { error: "Demasiados intentos. Espera unos minutos.", fields };
    if (/password/i.test(error.message)) return { error: "La contraseña no cumple los requisitos de seguridad.", fields };
    if (/sending|smtp|not authorized/i.test(error.message)) return { error: "No hemos podido enviar el correo de confirmación. Inténtalo más tarde.", fields };
    console.error("quickSignUp:", error.code, error.message);
    return { error: `No hemos podido crear la cuenta. Inténtalo de nuevo. (${error.code ?? "error"})`, fields };
  }
  if (data.session) redirect("/bienvenida");
  return { ok: `Te hemos enviado un correo a ${email} para confirmar tu cuenta.`, fields };
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const next = String(fd.get("next") ?? "/inicio");
  if (!email || !password) return { error: "Escribe tu correo o teléfono y tu contraseña", fields: { email } };
  const ip = await clientIp();
  const wait = await loginBlockedFor(email, ip);
  if (wait) return { error: `Demasiados intentos fallidos. Vuelve a intentarlo en ${wait} minutos.`, fields: { email } };
  const supabase = await createClient();
  // se puede entrar con el correo o con el número de móvil (con prefijo, p. ej. +34 612 345 678)
  const digits = email.replace(/[\s().-]/g, "");
  const isPhone = /^\+?\d{8,15}$/.test(digits);
  const phone = isPhone ? (digits.startsWith("+") ? digits : `+${digits}`) : "";
  const { error } = isPhone
    ? await supabase.auth.signInWithPassword({ phone, password })
    : await supabase.auth.signInWithPassword({ email, password });
  await recordLogin(email, ip, !error);
  if (error) {
    if (isPhone && /phone.*disabled|provider_disabled/i.test(error.message + (error.code ?? ""))) return { error: "El acceso con móvil todavía no está activado. Entra con tu correo.", fields: { email } };
    if (/not confirmed/i.test(error.message)) return { error: "Confirma tu correo antes de entrar. Revisa tu bandeja de entrada.", fields: { email } };
    return { error: "Correo/teléfono o contraseña incorrectos", fields: { email } };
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
  const { error } = await supabase.auth.updateUser({ password: p, data: { has_password: true } });
  if (error) return { error: /different/i.test(error.message) ? "La nueva contraseña debe ser distinta de la anterior" : "No se pudo cambiar la contraseña" };
  redirect("/inicio?pw=ok");
}

export async function resendConfirmation(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const supabase = await createClient();
  await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${await origin()}/auth/callback?next=/login` } });
  return { ok: "Si la cuenta está pendiente de confirmar, te hemos reenviado el correo." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/* =====================================================================
   ACCESO SIN CONTRASEÑA: código temporal por correo o por SMS
   Supabase envía un código de un solo uso (la "contraseña temporal").
   Caduca solo y no se guarda en ningún sitio en texto plano.
   ===================================================================== */
export type CodeState = { error?: string; ok?: string; step?: "code"; email?: string; phone?: string } | undefined;

export async function requestEmailCode(_: CodeState, fd: FormData): Promise<CodeState> {
  const mode = fd.get("mode") === "registro" ? "registro" : "login";
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const alias = String(fd.get("alias") ?? "").trim().slice(0, 40);
  if (!z.email().safeParse(email).success) return { error: "Escribe un correo válido, por ejemplo nombre@gmail.com" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: mode === "registro",
      emailRedirectTo: `${await origin()}/auth/callback?next=/inicio`,
      data: alias ? { display_name: alias } : undefined,
    },
  });
  if (error) {
    if (/rate limit|security purposes|seconds/i.test(error.message)) return { error: "Hemos enviado demasiados correos. Espera unos minutos e inténtalo de nuevo." };
    // En "entrar", no revelamos si el correo existe: mismo mensaje que si todo fue bien.
    if (!/signups not allowed|not found/i.test(error.message)) {
      console.error("requestEmailCode:", error.code, error.message);
      return { error: "No hemos podido enviar el código. Inténtalo de nuevo en un momento." };
    }
  }
  return { step: "code", email, ok: `Te hemos enviado una contraseña temporal (código de 6 cifras) a ${email}. Caduca en unos minutos.` };
}

export async function verifyEmailCode(_: CodeState, fd: FormData): Promise<CodeState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const token = String(fd.get("token") ?? "").replace(/\D/g, "");
  if (token.length < 6) return { step: "code", email, error: "Escribe el código completo." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { step: "code", email, error: "Código incorrecto o caducado. Pide uno nuevo si hace falta." };
  // la primera vez se propone guardar una contraseña para entrar luego sin código
  redirect(data.user?.user_metadata?.has_password ? "/inicio" : "/restablecer?primera=1");
}

const phoneRe = /^\+[1-9]\d{7,14}$/;
export async function requestPhoneCode(_: CodeState, fd: FormData): Promise<CodeState> {
  const phone = String(fd.get("prefix") ?? "") + String(fd.get("phone") ?? "").replace(/\D/g, "");
  if (!phoneRe.test(phone)) return { error: "Escribe un número de móvil válido." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) {
    if (/provider|sms|phone.*(disabled|not enabled)|unsupported/i.test(error.message)) return { error: "El acceso por teléfono todavía no está activado." };
    if (/rate limit|seconds/i.test(error.message)) return { error: "Espera un poco antes de pedir otro código." };
    console.error("requestPhoneCode:", error.code, error.message);
    return { error: "No hemos podido enviar el SMS. Inténtalo de nuevo." };
  }
  return { step: "code", phone, ok: `Te hemos enviado un código por SMS al ${phone}.` };
}

export async function verifyPhoneCode(_: CodeState, fd: FormData): Promise<CodeState> {
  const phone = String(fd.get("phone") ?? "");
  const token = String(fd.get("token") ?? "").replace(/\D/g, "");
  if (token.length < 6) return { step: "code", phone, error: "Escribe las 6 cifras." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) return { step: "code", phone, error: "Código incorrecto o caducado." };
  redirect(data.user?.user_metadata?.has_password ? "/inicio" : "/restablecer?primera=1");
}
