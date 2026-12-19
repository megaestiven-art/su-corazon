import { LegalDraft } from "@/components/Prose";
export const metadata = { title: "Términos y condiciones" };
export default function Page() {
  return (
    <LegalDraft title="Términos y condiciones" updated="diciembre de 2026">
      <h2>1. Requisitos</h2>
      <p>Debes tener al menos 18 años y aportar información veraz. Solo puedes tener una cuenta personal.</p>
      <h2>2. Tu cuenta</h2>
      <p>Eres responsable de mantener tu contraseña en secreto. Puedes eliminar tu cuenta en cualquier momento desde Ajustes.</p>
      <h2>3. Contenido</h2>
      <p>Conservas los derechos sobre tus fotos y textos, y nos concedes una licencia limitada para mostrarlos dentro del servicio mientras mantengas la cuenta. No publiques contenido ajeno sin permiso.</p>
      <h2>4. Suscripciones</h2>
      <p>Premium y VIP son suscripciones mensuales de renovación automática, cobradas mediante Stripe, que puedes cancelar cuando quieras; mantienes las ventajas hasta el final del periodo pagado. [Definir la política de reembolsos y el derecho de desistimiento con el asesor legal.]</p>
      <h2>5. Conducta</h2>
      <p>Debes cumplir las Normas de comunidad. Podemos suspender o eliminar las cuentas que las incumplan.</p>
      <h2>6. Limitación de responsabilidad</h2>
      <p>[Pendiente de redacción profesional.]</p>
    </LegalDraft>
  );
}
