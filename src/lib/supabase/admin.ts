import "server-only";
import { createClient } from "@supabase/supabase-js";

// Cliente con la clave de servicio: SOLO en el servidor (webhooks de Stripe, borrado de cuenta,
// acciones de administración ya autorizadas). Salta RLS, así que nunca se expone al navegador.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY en las variables de entorno del servidor");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
