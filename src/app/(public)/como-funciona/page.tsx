import Link from "next/link";
import { PageHero } from "@/components/Prose";
import { HeartLogo } from "@/components/HeartLogo";

export const metadata = { title: "Cómo funciona", description: "Crea tu perfil, descubre personas, conecta y conversa." };

const steps = [
  ["Crea tu perfil", "Regístrate con tu correo, confirma que eres mayor de 18 años y sube tus mejores fotos. Cuenta qué te gusta y qué buscas."],
  ["Descubre personas", "Te mostramos perfiles según tus preferencias de edad, distancia aproximada y género. Desliza a la derecha si te gusta, a la izquierda si no."],
  ["Encuentra coincidencias", "Si a esa persona también le gustas, ¡tenéis una conexión! Nadie puede escribirte si no os habéis elegido mutuamente."],
  ["Comienza a conversar", "Chat privado en tiempo real, con confirmación de lectura. Puedes compartir fotos, bloquear o denunciar en cualquier momento."],
  ["Conoce a alguien especial", "Cuando os sintáis cómodos, quedad en un lugar público. Consulta nuestros consejos de seguridad."],
];

export default function Page() {
  return (
    <>
      <PageHero title="Cómo funciona" intro="Una forma tranquila y segura de conocer gente nueva." />
      <ol className="mx-auto max-w-3xl space-y-4 px-4 py-8">{steps.map(([t, d], i) => (
        <li key={t} className="card flex gap-5 p-6"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-50 font-display text-xl text-rose-600">{i + 1}</span><div><h2 className="text-lg font-semibold">{t}</h2><p className="mt-1 text-ink/65">{d}</p></div></li>
      ))}</ol>
      <div className="text-center"><HeartLogo size={48} animated className="mx-auto" /><Link href="/registro" className="btn btn-primary mt-6">CREAR MI PERFIL</Link></div>
    </>
  );
}
