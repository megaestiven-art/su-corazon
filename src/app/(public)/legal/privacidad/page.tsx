import { LegalDraft } from "@/components/Prose";
export const metadata = { title: "Política de privacidad" };
export default function Page() {
  return (
    <LegalDraft title="Política de privacidad" updated="diciembre de 2026">
      <h2>1. Responsable</h2>
      <p>[Titular, datos de contacto y, si existe, del delegado de protección de datos.]</p>
      <h2>2. Qué datos tratamos</h2>
      <ul>
        <li>Datos de cuenta: correo, contraseña (cifrada por el proveedor de autenticación), fecha de nacimiento.</li>
        <li>Datos de perfil: nombre, ciudad, género (opcional), preferencias, descripción, intereses y fotografías.</li>
        <li>Datos de uso: Me gusta, coincidencias, mensajes, notificaciones, denuncias y bloqueos.</li>
        <li>Verificación: teléfono (opcional) y selfie de verificación, que se elimina tras revisarlo.</li>
        <li>Pagos: los gestiona Stripe; no almacenamos datos de tarjetas.</li>
      </ul>
      <p>Algunos datos que compartes en una app de citas (por ejemplo, la orientación que se deduce de tus preferencias) pueden considerarse categorías especiales de datos. [El asesor legal debe determinar la base jurídica adecuada, previsiblemente el consentimiento explícito.]</p>
      <h2>3. Finalidades</h2>
      <p>Prestar el servicio, mostrar tu perfil a otras personas, la seguridad y moderación de la plataforma, la gestión de suscripciones y la atención de consultas.</p>
      <h2>4. Encargados del tratamiento</h2>
      <p>Supabase (base de datos, autenticación y almacenamiento), Stripe (pagos), el proveedor de alojamiento y, si se activa, el proveedor de SMS. [Indicar ubicaciones y garantías de las transferencias internacionales.]</p>
      <h2>5. Conservación</h2>
      <p>Mientras mantengas la cuenta. Al eliminarla, se borran el perfil, las fotos, las coincidencias y los mensajes. Los registros de pagos se conservan durante el plazo legal. [Completar.]</p>
      <h2>6. Tus derechos</h2>
      <p>Acceso, rectificación, supresión (puedes eliminar tu cuenta desde Ajustes), oposición, limitación y portabilidad, escribiendo a [correo]. También puedes reclamar ante la autoridad de control (en España, la AEPD).</p>
    </LegalDraft>
  );
}
