import { LegalDraft } from "@/components/Prose";
export const metadata = { title: "Aviso legal" };
export default function Page() {
  return (
    <LegalDraft title="Aviso legal" updated="diciembre de 2026">
      <h2>1. Titular del sitio</h2>
      <p>[Nombre o razón social] · NIF/CIF: [pendiente] · Domicilio: [pendiente] · Correo: [pendiente] · Datos registrales: [si procede].</p>
      <h2>2. Objeto</h2>
      <p>Este sitio ofrece un servicio en línea para que personas mayores de 18 años se conozcan. El acceso implica la aceptación de este aviso, de los Términos y condiciones y de las Normas de comunidad.</p>
      <h2>3. Propiedad intelectual</h2>
      <p>El diseño, el logotipo y el código pertenecen al titular. El contenido que publican los usuarios pertenece a sus autores, que conceden la licencia descrita en los Términos.</p>
      <h2>4. Responsabilidad</h2>
      <p>El titular adopta medidas razonables de seguridad y moderación, pero no puede garantizar la veracidad de la información que publican los usuarios. [Completar según asesoramiento legal.]</p>
      <h2>5. Legislación aplicable</h2>
      <p>[Pendiente de definir por el asesor legal.]</p>
    </LegalDraft>
  );
}
