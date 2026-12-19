"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestReset } from "../actions";
import { Alert, Submit } from "@/components/ui/FormBits";

export default function Page() {
  const [state, action] = useActionState(requestReset, undefined);
  return (
    <form action={action} className="card space-y-4 p-7">
      <h1 className="text-center font-display text-3xl">Recuperar contraseña</h1>
      <p className="text-center text-sm text-ink/60">Te enviaremos un enlace seguro para crear una nueva.</p>
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.ok && <Alert kind="ok">{state.ok}</Alert>}
      <div><label className="label" htmlFor="email">Correo electrónico</label><input className="input" id="email" name="email" type="email" required /></div>
      <Submit>Enviar enlace</Submit>
      <p className="text-center text-sm"><Link href="/login" className="text-rose-600">Volver a iniciar sesión</Link></p>
    </form>
  );
}
