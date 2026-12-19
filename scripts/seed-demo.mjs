// Crea perfiles de DEMOSTRACIÓN (is_demo = true) con ilustraciones, separados de los usuarios reales.
// Uso: node --env-file=.env.local scripts/seed-demo.mjs        (añadir --remove para borrarlos)
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { demoPeople } from "./gen-demo-portraits.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY"); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });

const extra = {
  lucia: { g: "woman", city: ["Valencia", 39.4699, -0.3763], age: 29, goal: "serious", bio: "Arquitecta de día, bailarina de swing de noche. Busco a alguien con quien perderme en mercados y librerías.", interests: ["Viajes", "Jazz", "Arquitectura"], music: ["Jazz", "Soul"], langs: ["Español", "Inglés"] },
  marco: { g: "man", city: ["Madrid", 40.4168, -3.7038], age: 33, goal: "serious", bio: "Cocinero aficionado y escalador los fines de semana. Te preparo la mejor tortilla de Madrid.", interests: ["Escalada", "Cocina", "Cine"], music: ["Indie", "Rock"], langs: ["Español", "Italiano"] },
  sara: { g: "woman", city: ["Sevilla", 37.3891, -5.9845], age: 31, goal: "unsure", bio: "Profesora de danza. Me encantan las tardes de libro y terraza.", interests: ["Danza", "Libros", "Flamenco"], music: ["Flamenco", "R&B"], langs: ["Español", "Francés"] },
  daniel: { g: "man", city: ["Bilbao", 43.263, -2.935], age: 27, goal: "casual", bio: "Surf en invierno, cine en verano. Ingeniero curioso.", interests: ["Surf", "Cine", "Tecnología"], music: ["Electrónica"], langs: ["Español", "Euskera", "Inglés"] },
  elena: { g: "woman", city: ["Madrid", 40.4168, -3.7038], age: 35, goal: "serious", bio: "Médica, corredora y fan de los museos un domingo por la mañana.", interests: ["Running", "Museos", "Vino"], music: ["Clásica", "Pop"], langs: ["Español", "Inglés"] },
  javier: { g: "man", city: ["Barcelona", 41.3874, 2.1686], age: 38, goal: "serious", bio: "Fotógrafo. Te enseño mis rincones favoritos de Barcelona.", interests: ["Fotografía", "Senderismo"], music: ["Bossa nova"], langs: ["Español", "Catalán"] },
  noa: { g: "woman", city: ["Málaga", 36.7213, -4.4214], age: 26, goal: "friendship", bio: "Diseñadora gráfica. Playa, ilustración y conciertos pequeños.", interests: ["Ilustración", "Playa", "Conciertos"], music: ["Indie pop"], langs: ["Español", "Inglés"] },
  adrian: { g: "man", city: ["Valencia", 39.4699, -0.3763], age: 30, goal: "unsure", bio: "Músico y profe de guitarra. Paella los domingos, obligatorio.", interests: ["Música", "Cocina", "Ciclismo"], music: ["Funk", "Jazz"], langs: ["Español", "Inglés"] },
  irene: { g: "woman", city: ["Barcelona", 41.3874, 2.1686], age: 32, goal: "serious", bio: "Bióloga marina. Busco alguien que no se maree en barco.", interests: ["Mar", "Buceo", "Documentales"], music: ["Folk"], langs: ["Español", "Catalán", "Inglés"] },
  hugo: { g: "man", city: ["Sevilla", 37.3891, -5.9845], age: 34, goal: "casual", bio: "Abogado que preferiría ser chef. Planes improvisados bienvenidos.", interests: ["Gastronomía", "Pádel", "Viajes"], music: ["Pop", "Rumba"], langs: ["Español", "Inglés"] },
};

const birth = (age) => { const d = new Date(); d.setFullYear(d.getFullYear() - age); d.setMonth(d.getMonth() - 2); return d.toISOString().slice(0, 10); };

async function removeAll() {
  const { data } = await db.from("profiles").select("id").eq("is_demo", true);
  for (const p of data ?? []) {
    const { data: files } = await db.storage.from("profile-photos").list(p.id);
    if (files?.length) await db.storage.from("profile-photos").remove(files.map((f) => `${p.id}/${f.name}`));
    await db.auth.admin.deleteUser(p.id);
  }
  console.log(`Eliminados ${data?.length ?? 0} perfiles demo`);
}

if (process.argv.includes("--remove")) { await removeAll(); process.exit(0); }

for (const person of demoPeople) {
  const x = extra[person.slug];
  const email = `demo-${person.slug}@demo.invalid`;
  const { data: list } = await db.from("profiles").select("id").eq("is_demo", true).eq("display_name", person.name);
  if (list?.length) { console.log("ya existe", person.name); continue; }
  const { data: created, error } = await db.auth.admin.createUser({
    email, password: randomBytes(24).toString("base64url"), email_confirm: true,
    user_metadata: { display_name: person.name, birthdate: birth(x.age), city: x.city[0], city_lat: x.city[1], city_lon: x.city[2], gender: x.g, seeking: [], relationship_goal: x.goal },
  });
  if (error) { console.error(person.name, error.message); continue; }
  const id = created.user.id;
  await db.from("profiles").update({ is_demo: true, bio: x.bio, interests: x.interests, music: x.music, languages: x.langs, hobbies: x.interests.slice(0, 2), activities: [x.interests[0]] }).eq("id", id);
  // PNG pregenerado desde la ilustración (public/demo/*.png): el bucket no admite SVG por seguridad
  const path = `${id}/demo-${person.slug}.png`;
  const up = await db.storage.from("profile-photos").upload(path, readFileSync(new URL(`../public/demo/${person.slug}.png`, import.meta.url)), { contentType: "image/png", upsert: true });
  if (up.error) { console.error("foto", up.error.message); continue; }
  await db.from("profile_photos").insert({ user_id: id, path, status: "approved", is_main: true });
  console.log("creado", person.name);
}
