import { LegalDraft } from "@/components/Prose";
export const metadata = { title: "Normas de comunidad" };
export default function Page() {
  return (
    <LegalDraft title="Normas de comunidad" updated="diciembre de 2026">
      <p>Queremos un espacio respetuoso y seguro. Estas normas se aplican a perfiles, fotos y mensajes.</p>
      <h2>Está prohibido</h2>
      <ul>
        <li>Ser menor de 18 años o hacerse pasar por otra persona.</li>
        <li>Acosar, amenazar, insultar o discriminar.</li>
        <li>Pedir dinero, inversiones o datos bancarios, o promocionar servicios.</li>
        <li>Publicar desnudos, contenido sexual explícito o violento, o fotos de otras personas sin su permiso.</li>
        <li>Compartir datos personales de terceros.</li>
        <li>Crear perfiles falsos, automatizados o de spam.</li>
      </ul>
      <h2>Qué hacemos</h2>
      <p>Revisamos las denuncias y moderamos las fotos. Según la gravedad, avisamos, ocultamos contenido, suspendemos o eliminamos cuentas, y en los casos graves colaboramos con las autoridades.</p>
      <h2>Qué puedes hacer tú</h2>
      <p>Usa «Bloquear» y «Denunciar» desde el perfil o el chat. Tu denuncia es anónima para la otra persona.</p>
    </LegalDraft>
  );
}
