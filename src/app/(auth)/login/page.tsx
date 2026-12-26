import type { Metadata } from "next";
import { AuthPanel } from "../AuthPanel";
import { enabledProviders } from "@/lib/auth-providers";
import { safePath } from "@/lib/site-url";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; confirmado?: string }> }) {
  const sp = await searchParams;
  const next = safePath(sp.next);
  return <AuthPanel initial="entrar" next={next} linkError={sp.error === "enlace"} providerError={sp.error === "proveedor"} confirmed={sp.confirmado === "1"} providers={await enabledProviders()} />;
}
