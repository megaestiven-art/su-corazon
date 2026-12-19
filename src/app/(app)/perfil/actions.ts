"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cities } from "@/config/site";

const tags = z.string().transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12).map((x) => x.slice(0, 30)));

const schema = z.object({
  display_name: z.string().trim().min(2).max(40),
  bio: z.string().max(600),
  city: z.string().refine((c) => cities.some((x) => x.name === c), "Ciudad no válida"),
  gender: z.enum(["woman", "man", "nonbinary", "other", ""]),
  show_gender: z.literal("on").optional(),
  relationship_goal: z.enum(["serious", "casual", "friendship", "unsure"]),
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
    ...p.data, gender: p.data.gender || null, show_gender: !!p.data.show_gender, city_lat: c.lat, city_lon: c.lon,
  }).eq("id", u.user.id);
  if (error) return { error: "No se pudo guardar" };
  revalidatePath("/perfil");
  return { ok: "Perfil guardado" };
}
