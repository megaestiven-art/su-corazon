import type { Metadata } from "next";
import { AuthPanel } from "../AuthPanel";
import { enabledProviders } from "@/lib/auth-providers";

export const metadata: Metadata = { title: "Crear mi cuenta" };
export default async function Page() { return <AuthPanel initial="registro" providers={await enabledProviders()} />; }
