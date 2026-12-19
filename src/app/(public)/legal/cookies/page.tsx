import { LegalDraft } from "@/components/Prose";
export const metadata = { title: "Política de cookies" };
export default function Page() {
  return (
    <LegalDraft title="Política de cookies" updated="diciembre de 2026">
      <h2>Cookies que usamos</h2>
      <ul>
        <li><b>Sesión de autenticación</b> (sb-*): técnicas y necesarias para mantener tu sesión iniciada de forma segura.</li>
        <li><b>sc_onb_skip</b>: técnica; recuerda que has decidido completar tu perfil más tarde.</li>
        <li><b>Stripe</b>: en las páginas de pago, Stripe puede usar cookies propias para prevenir el fraude.</li>
      </ul>
      <p>Actualmente no usamos cookies de analítica ni de publicidad. Si se añaden, se pedirá tu consentimiento previo mediante un banner de configuración. [Revisar con el asesor legal.]</p>
      <p>Además, el navegador puede guardar localmente la foto que eliges durante el registro hasta que confirmas tu correo; se borra al subirla.</p>
    </LegalDraft>
  );
}
