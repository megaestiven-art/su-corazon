import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./env";
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // llamado desde un Server Component: el middleware ya refresca la sesión
        }
      },
    },
  });
}

/** Usuario autenticado (verificado contra Supabase Auth, no solo la cookie) o redirección a /login. */
export async function requireUser(next?: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return { supabase, user: data.user };
}

export async function requireAdmin() {
  const { supabase, user } = await requireUser("/admin");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/inicio");
  return { supabase, user };
}
