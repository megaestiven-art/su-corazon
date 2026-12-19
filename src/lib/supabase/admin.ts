import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, serviceKey } from "./env";

// Cliente con la clave de servicio: SOLO en el servidor (webhooks de Stripe, borrado de cuenta,
// acciones de administración ya autorizadas). Salta RLS, así que nunca se expone al navegador.
export function createAdminClient() {
  return createClient(SUPABASE_URL, serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
