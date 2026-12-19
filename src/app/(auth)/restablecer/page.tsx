"use client";
import Link from "next/link";
import { Suspense, useActionState, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { updatePassword } from "../actions";
import { Alert, Submit } from "@/components/ui/FormBits";

export default function Page() {
  return <Suspense><PasswordForm /></Suspense>;
}

function PasswordForm() {
  const [state, action] = useActionState(updatePassword, undefined);
  // el correo va en un campo «username» para que el iPhone/Android guarde la contraseña asociada a la cuenta
  const [email, setEmail] = useState("");
  useEffect(() => { createClient().auth.getUser().then(({ data }) => setEmail(data.user?.email || (data.user?.phone ? `+${data.user.phone}` : ""))); }, []);
  const first = useSearchParams().get("primera") === "1";
  return (
    <form action={action} className="card space-y-4 p-7">
      <h1 className="text-center font-display text-3xl">{first ? "Guarda una contraseña" : "Editar contraseña"}</h1>
      <p className="text-center text-sm text-ink/60">{first ? "Así la próxima vez entras con tu correo o tu móvil y esta contraseña, sin esperar ningún código. Tu iPhone la puede guardar." : "Crea tu propia contraseña para entrar también sin código temporal."}</p>
      {state?.error && <Alert>{state.error}</Alert>}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <div><label className="label" htmlFor="password">Nueva contraseña</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
      <div><label className="label" htmlFor="password2">Repite la contraseña</label><input className="input" id="password2" name="password2" type="password" autoComplete="new-password" required /></div>
      <Submit>Guardar contraseña</Submit>
      {first && <Link href="/inicio" className="block min-h-11 py-3 text-center text-sm text-ink/55">Ahora no</Link>}
    </form>
  );
}
