"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cities, zodiacSigns, hasKidsOptions, wantsKidsOptions } from "@/config/site";

const tags = z.string().transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12).map((x) => x.slice(0, 30)));

const schema = z.object({
  display_name: z.string().trim().min(2).max(40),
  bio: z.string().max(500, "La biografía admite como máximo 500 caracteres"),
  city: z.string().refine((c) => cities.some((x) => x.name === c), "Ciudad no válida"),
  gender: z.enum(["woman", "man", "nonbinary", "other", ""]),
  show_gender: z.literal("on").optional(),
  relationship_goal: z.enum(["serious", "casual", "friendship", "unsure"]),
  zodiac_sign: z.string().refine((v) => v === "" || v in zodiacSigns, "Signo no válido"),
  has_kids: z.string().refine((v) => v === "" || v in hasKidsOptions, "Respuesta no válida"),
  wants_kids: z.string().refine((v) => v === "" || v in wantsKidsOptions, "Respuesta no válida"),
  hobbies: tags, interests: tags, music: tags, activities: tags, languages: tags,
});

export async function saveProfile(_: unknown, fd: FormData) {
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { error: "Sesión caducada" };
  const c = cities.find((x) => x.name === p.data.city)!;
  const { error } = await supabase.from("profiles").update({
    ...p.data, gender: p.data.gender || null,
    zodiac_sign: p.data.zodiac_sign || null, has_kids: p.data.has_kids || null, wants_kids: p.data.wants_kids || null, show_gender: !!p.data.show_gender, city_lat: c.lat, city_lon: c.lon,
  }).eq("id", u.user.id);
  if (error) return { error: error.message.includes("500") ? "La biografía admite como máximo 500 caracteres" : "No se pudo guardar" };
  revalidatePath("/perfil");
  return { ok: "Perfil guardado" };
}
