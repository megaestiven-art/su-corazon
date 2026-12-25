import type { Metadata } from "next";
import { AuthPanel } from "../AuthPanel";
import { enabledProviders } from "@/lib/auth-providers";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; confirmado?: string }> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/inicio";
  return <AuthPanel initial="entrar" next={next} linkError={sp.error === "enlace"} confirmed={sp.confirmado === "1"} providers={await enabledProviders()} />;
}
