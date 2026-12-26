import { PageHero } from "@/components/Prose";
import { ContactForm } from "./ContactForm";
import { site } from "@/config/site";

export const metadata = { title: "Contacto" };

export default function Page() {
  return (
    <>
      <PageHero title="Contacto" intro="¿Dudas, sugerencias o un problema con tu cuenta? Escríbenos." />
      <div className="mx-auto max-w-xl px-4 py-8">
        <ContactForm />
        <p className="mt-6 text-center text-sm text-ink/50">{site.contactEmail && <>También puedes escribirnos a <a className="text-rose-600" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>. </>}Para denunciar un perfil, usa el botón «Denunciar» dentro de la app: es más rápido.</p>
      </div>
    </>
  );
}
