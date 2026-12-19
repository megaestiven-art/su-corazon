"use client";
import { useActionState } from "react";
import { updatePassword } from "../actions";
import { Alert, Submit } from "@/components/ui/FormBits";

export default function Page() {
  const [state, action] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="card space-y-4 p-7">
      <h1 className="text-center font-display text-3xl">Nueva contraseña</h1>
      {state?.error && <Alert>{state.error}</Alert>}
      <div><label className="label" htmlFor="password">Nueva contraseña</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
      <div><label className="label" htmlFor="password2">Repite la contraseña</label><input className="input" id="password2" name="password2" type="password" autoComplete="new-password" required /></div>
      <Submit>Guardar contraseña</Submit>
    </form>
  );
}
