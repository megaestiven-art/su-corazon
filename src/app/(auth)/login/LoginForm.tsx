"use client";
import Link from "next/link";
import { useActionState } from "react";
import { MostrarContrasena } from "../MostrarContrasena";
import { signIn } from "../actions";
import { Alert, Submit } from "@/components/ui/FormBits";

export function LoginForm({ next, linkError }: { next: string; linkError: boolean }) {
  const [state, action] = useActionState(signIn, undefined);
  return (
    <form action={action} className="card space-y-4 p-7">
      <h1 className="text-center font-display text-3xl">Bienvenida, bienvenido</h1>
      <p className="text-center text-sm text-ink/60">Entra para seguir conociendo personas.</p>
      {linkError && <Alert>El enlace no es válido o ha caducado. Solicita uno nuevo.</Alert>}
      {state?.error && <Alert>{state.error}</Alert>}
      <input type="hidden" name="next" value={next} />
      <div><label className="label" htmlFor="email">Correo electrónico</label><input className="input" id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.fields?.email} /></div>
      <div>
        <div className="flex items-center justify-between"><label className="label" htmlFor="password">Contraseña</label><Link href="/recuperar" className="mb-1 text-xs text-rose-600 hover:underline">¿La has olvidado?</Link></div>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
        <MostrarContrasena target="password" />
      </div>
      <Submit>Iniciar sesión</Submit>
      <p className="text-center text-sm text-ink/60">¿Aún no tienes cuenta? <Link href="/registro" className="font-semibold text-rose-600">Regístrate gratis</Link></p>
    </form>
  );
}
