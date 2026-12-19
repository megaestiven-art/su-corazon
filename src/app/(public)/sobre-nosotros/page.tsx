import { PageHero } from "@/components/Prose";
import { HeartLogo } from "@/components/HeartLogo";

export const metadata = { title: "Sobre nosotros" };

export default function Page() {
  return (
    <>
      <PageHero title="Sobre nosotros" intro="Creemos que las mejores historias empiezan con una conexión sincera." />
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 text-lg leading-relaxed text-ink/75">
        <div className="flex justify-center"><HeartLogo size={80} animated className="heart-glow" /></div>
        <p>Nuestro símbolo es un corazón grande con otro pequeño en su centro: la idea de que conocer a alguien es descubrir lo que lleva dentro. Por eso nos llamamos <b>Su Corazón</b>.</p>
        <p>Construimos una plataforma de citas cuidada, sencilla y segura, donde la tranquilidad de las personas está por delante de las métricas: nadie puede escribirte sin una conexión mutua, tu ubicación nunca es exacta y siempre puedes bloquear o denunciar.</p>
        <p>Somos un proyecto en crecimiento. Si tienes ideas o sugerencias, nos encantará leerte en la página de contacto.</p>
      </div>
    </>
  );
}
