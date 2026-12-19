import type { Metadata } from "next";
import { RegisterForm } from "./RegisterForm";
export const metadata: Metadata = { title: "Crear mi perfil" };
export default function Page() { return <RegisterForm />; }
