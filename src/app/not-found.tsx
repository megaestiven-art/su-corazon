import Link from "next/link";
import { HeartLogo } from "@/components/HeartLogo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center p-6 text-center">
      <HeartLogo size={72} animated className="heart-glow" />
      <h1 className="mt-6 font-display text-4xl">Página no encontrada</h1>
      <p className="mt-2 text-ink/60">Puede que el perfil ya no esté disponible o que el enlace sea incorrecto.</p>
      <Link href="/" className="btn btn-primary mt-6">Volver al inicio</Link>
    </div>
  );
}
