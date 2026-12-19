import { PageHero } from "@/components/Prose";
import { HeartLogo } from "@/components/HeartLogo";

export const metadata = { title: "Seguridad", description: "Cómo protegemos tu cuenta y consejos para citas seguras." };

const measures = [
  ["Solo mayores de 18", "Comprobamos la edad en el registro y en la base de datos; puedes denunciar cualquier perfil que parezca de un menor."],
  ["Chat solo con coincidencias", "Nadie puede escribirte sin que ambos os hayáis dado Me gusta."],
  ["Ubicación aproximada", "Solo mostramos tu ciudad y una distancia redondeada. Nunca tu dirección ni tu posición exacta."],
  ["Verificación", "Correo obligatorio, teléfono opcional y verificación de fotos con un selfie revisado por personas."],
  ["Moderación", "Revisamos fotos y denuncias. Los perfiles que incumplen las normas se suspenden."],
  ["Protección de la cuenta", "Límite de intentos de inicio de sesión, contraseñas robustas, sesiones seguras y fotos privadas con enlaces temporales."],
];
const tips = [
  "Nunca envíes dinero, tarjetas regalo, criptomonedas ni códigos de verificación a alguien que has conocido aquí.",
  "Desconfía de quien quiere salir de la plataforma enseguida o evita las videollamadas.",
  "Para la primera cita, quedad en un lugar público y cuéntale a alguien de confianza dónde vas.",
  "No compartas tu dirección, lugar de trabajo ni datos bancarios.",
  "Si algo te incomoda, bloquea y denuncia. Lo revisaremos.",
];

export default function Page() {
  return (
    <>
      <PageHero title="Tu seguridad, primero" intro="Lo que hacemos para protegerte y lo que puedes hacer tú." />
      <div className="mx-auto grid max-w-5xl gap-4 px-4 py-8 md:grid-cols-3">{measures.map(([t, d]) => (
        <div key={t} className="card p-6"><HeartLogo size={26} /><h2 className="mt-3 font-semibold">{t}</h2><p className="mt-1 text-sm text-ink/65">{d}</p></div>
      ))}</div>
      <section className="mx-auto max-w-3xl px-4 py-8">
        <h2 className="font-display text-3xl">Consejos para citas seguras</h2>
        <ul className="mt-4 space-y-3">{tips.map((t) => <li key={t} className="card p-4 text-sm">{t}</li>)}</ul>
        <p className="mt-6 text-sm text-ink/60">Si estás en peligro, llama al <b>112</b>. En España, el teléfono <b>016</b> atiende a víctimas de violencia machista (no deja rastro en la factura).</p>
      </section>
    </>
  );
}
