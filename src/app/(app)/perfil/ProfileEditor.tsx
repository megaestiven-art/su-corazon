"use client";
import { useActionState, useState } from "react";
import { saveProfile } from "./actions";
import { Alert, Submit } from "@/components/ui/FormBits";
import { cities, genders, relationshipGoals, zodiacSigns, hasKidsOptions, wantsKidsOptions } from "@/config/site";
import type { Profile } from "@/lib/types";

export function ProfileEditor({ profile: p }: { profile: Profile }) {
  const [state, action] = useActionState(saveProfile, undefined);
  const [bioLen, setBioLen] = useState(p.bio.length);
  const tag = (name: keyof Profile, label: string, ph: string) => (
    <div><label className="label" htmlFor={name}>{label} <span className="font-normal text-ink/40">(separados por comas)</span></label><input id={name} name={name} className="input" defaultValue={(p[name] as string[]).join(", ")} placeholder={ph} /></div>
  );
  return (
    <form action={action} className="card space-y-4 p-6">
      <h2 className="text-lg font-semibold">Sobre mí</h2>
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.ok && <Alert kind="ok">{state.ok}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="display_name">Nombre</label><input id="display_name" name="display_name" className="input" defaultValue={p.display_name} required minLength={2} maxLength={40} /></div>
        <div><label className="label" htmlFor="city">Ciudad</label><select id="city" name="city" className="input" defaultValue={p.city}>{cities.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
        <div><label className="label" htmlFor="gender">Género</label><select id="gender" name="gender" className="input" defaultValue={p.gender ?? ""}><option value="">Prefiero no decirlo</option>{Object.entries(genders).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label className="mt-2 flex items-center gap-2 text-xs text-ink/60"><input type="checkbox" name="show_gender" defaultChecked={p.show_gender} className="accent-rose-600" />Mostrar mi género en el perfil</label></div>
        <div><label className="label" htmlFor="relationship_goal">Busco</label><select id="relationship_goal" name="relationship_goal" className="input" defaultValue={p.relationship_goal}>{Object.entries(relationshipGoals).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label className="label" htmlFor="zodiac_sign">Signo zodiacal</label><select id="zodiac_sign" name="zodiac_sign" className="input" defaultValue={p.zodiac_sign ?? ""}><option value="">Sin indicar</option>{Object.entries(zodiacSigns).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="label" htmlFor="has_kids">¿Tienes hijos?</label><select id="has_kids" name="has_kids" className="input" defaultValue={p.has_kids ?? ""}><option value="">Sin indicar</option>{Object.entries(hasKidsOptions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="label" htmlFor="wants_kids">¿Quieres hijos?</label><select id="wants_kids" name="wants_kids" className="input" defaultValue={p.wants_kids ?? ""}><option value="">Sin indicar</option>{Object.entries(wantsKidsOptions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      <div>
        <div className="flex items-baseline justify-between"><label className="label" htmlFor="bio">Biografía</label><span data-testid="bio-count" className={`text-xs tabular-nums ${bioLen >= 500 ? "font-semibold text-rose-500" : bioLen >= 450 ? "text-amber-500" : "text-ink/45"}`}>{bioLen}/500</span></div>
        <textarea id="bio" name="bio" className="input min-h-28" maxLength={500} defaultValue={p.bio.slice(0, 500)} onChange={(e) => setBioLen(e.target.value.length)} />
        <p className="mt-1 text-xs text-ink/45">Máximo 500 caracteres. No incluyas teléfonos, redes sociales ni direcciones: protege tu privacidad.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {tag("hobbies", "Aficiones", "Fotografía, yoga")}
        {tag("interests", "Intereses", "Viajes, cine")}
        {tag("music", "Música favorita", "Jazz, indie")}
        {tag("activities", "Actividades favoritas", "Senderismo, cocinar")}
        {tag("languages", "Idiomas", "Español, Inglés")}
      </div>
      <p className="text-xs text-ink/45">La fecha de nacimiento no se puede cambiar desde aquí. Si hay un error, contacta con soporte.</p>
      <div className="max-w-xs"><Submit>Guardar cambios</Submit></div>
    </form>
  );
}
