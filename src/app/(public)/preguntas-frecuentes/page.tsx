import { PageHero } from "@/components/Prose";

export const metadata = { title: "Preguntas frecuentes" };

const faq = [
  ["¿Es gratis?", "Sí. Crear tu perfil, descubrir personas, tener coincidencias y chatear con ellas es gratis. Premium y VIP añaden más Me gusta, ver quién te ha dado Me gusta, filtros avanzados, deshacer y destacados."],
  ["¿Quién puede escribirme?", "Solo las personas con las que tienes una coincidencia mutua."],
  ["¿Se ve mi ubicación exacta?", "No. Solo tu ciudad y una distancia aproximada redondeada a 5 km."],
  ["¿Cómo cancelo mi suscripción?", "Desde Ajustes → Suscripción → Gestionar suscripción. Mantienes las ventajas hasta el final del periodo pagado."],
  ["¿Qué pasa si denuncio a alguien?", "Nuestro equipo revisa la denuncia. La otra persona no sabe quién la ha denunciado. Además, puedes bloquearla al instante."],
  ["¿Cómo elimino mi cuenta?", "Desde Ajustes → Eliminar cuenta. Se borran de forma definitiva tu perfil, fotos, conexiones y mensajes."],
  ["¿Qué son los perfiles «Demo»?", "Perfiles de demostración con ilustraciones para enseñar cómo funciona la plataforma. No son personas reales y siempre llevan la etiqueta «Demo»."],
  ["¿Por qué verificar mis fotos?", "Los perfiles verificados generan más confianza y aparecen con una insignia. El selfie de verificación solo lo ve el equipo de moderación y se borra después."],
];

export default function Page() {
  return (
    <>
      <PageHero title="Preguntas frecuentes" />
      <div className="mx-auto max-w-3xl space-y-3 px-4 py-8">{faq.map(([q, a]) => (
        <details key={q} className="card group p-5"><summary className="flex cursor-pointer list-none items-center justify-between font-semibold">{q}<span className="text-rose-500 transition group-open:rotate-45">+</span></summary><p className="mt-3 text-ink/70">{a}</p></details>
      ))}</div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }) }} />
    </>
  );
}
