// Da permisos de administración a una cuenta existente.
// Uso: node --env-file=.env.local scripts/make-admin.mjs correo@ejemplo.com [moderator]
import { createClient } from "@supabase/supabase-js";
const [email, role = "admin"] = process.argv.slice(2);
if (!email) { console.error("Uso: make-admin.mjs <correo> [admin|moderator]"); process.exit(1); }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
let page = 1, user;
while (!user) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (data.users.length < 1000) break;
  page++;
}
if (!user) { console.error("No existe ninguna cuenta con ese correo"); process.exit(1); }
const { error } = await db.from("admin_users").upsert({ user_id: user.id, role });
if (error) throw error;
await db.from("admin_audit_log").insert({ admin_id: null, action: "grant_admin_cli", target_user_id: user.id, details: { role } });
console.log(`${email} ahora es ${role}`);
