"use client";
import { useActionState } from "react";
import { createProfile } from "./actions";
import { Alert, Submit } from "@/components/ui/FormBits";
import { cities } from "@/config/site";

export function CreateProfile() {
  const [state, action] = useActionState(createProfile, undefined);
  return (
    <form action={action} className="card space-y-4 p-7">
      <h1 className="font-display text-3xl">Crea tu perfil</h1>
      {state?.error && <Alert>{state.error}</Alert>}
      <div><label className="label" htmlFor="n">Nombre</label><input id="n" name="display_name" className="input" required minLength={2} maxLength={40} /></div>
      <div><label className="label" htmlFor="b">Fecha de nacimiento</label><input id="b" name="birthdate" type="date" className="input" required /></div>
      <div><label className="label" htmlFor="c">Ciudad</label><select id="c" name="city" className="input" required defaultValue=""><option value="" disabled>Elige</option>{cities.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
      <Submit>Continuar</Submit>
    </form>
  );
}
