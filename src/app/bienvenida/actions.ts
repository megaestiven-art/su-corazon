"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cities } from "@/config/site";

const list = (s: unknown) => String(s ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12).map((x) => x.slice(0, 30));

export async function saveIntro(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/login");
  const bio = String(fd.get("bio") ?? "").slice(0, 500);
  const { error } = await supabase.from("profiles").update({ bio, interests: list(fd.get("interests")) }).eq("id", u.user.id);
  if (error) return { error: "No se pudo guardar" };
  // sin foto todavía: deja pasar a la app (aparecerá un aviso hasta que suba una)
  (await cookies()).set("sc_onb_skip", "1", { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/" });
  redirect("/inicio?bienvenida=1");
}

export async function skipOnboarding() {
  (await cookies()).set("sc_onb_skip", "1", { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/" });
  redirect("/inicio");
}

const schema = z.object({
  display_name: z.string().trim().min(2).max(40),
  birthdate: z.string(),
  city: z.string().refine((c) => cities.some((x) => x.name === c)),
});

export async function createProfile(_: unknown, fd: FormData) {
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Revisa los datos" };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/login");
  const c = cities.find((x) => x.name === p.data.city)!;
  const { error } = await supabase.from("profiles").insert({ id: u.user.id, ...p.data, city_lat: c.lat, city_lon: c.lon });
  if (error) return { error: error.message.includes("18") ? "Debes ser mayor de 18 años" : "No se pudo crear el perfil" };
  redirect("/bienvenida");
}
