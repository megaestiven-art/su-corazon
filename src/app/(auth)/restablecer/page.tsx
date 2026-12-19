"use client";
import { useActionState, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { updatePassword } from "../actions";
import { Alert, Submit } from "@/components/ui/FormBits";

export default function Page() {
  const [state, action] = useActionState(updatePassword, undefined);
  // el correo va en un campo «username» para que el iPhone/Android guarde la contraseña asociada a la cuenta
  const [email, setEmail] = useState("");
  useEffect(() => { createClient().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); }, []);
  return (
    <form action={action} className="card space-y-4 p-7">
      <h1 className="text-center font-display text-3xl">Editar contraseña</h1>
      <p className="text-center text-sm text-ink/60">Crea tu propia contraseña para entrar también sin código temporal.</p>
      {state?.error && <Alert>{state.error}</Alert>}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <div><label className="label" htmlFor="password">Nueva contraseña</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
      <div><label className="label" htmlFor="password2">Repite la contraseña</label><input className="input" id="password2" name="password2" type="password" autoComplete="new-password" required /></div>
      <Submit>Guardar contraseña</Submit>
    </form>
  );
}
