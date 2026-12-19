"use client";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { signUp } from "../actions";
import { Alert, Submit } from "@/components/ui/FormBits";
import { cities, genders, relationshipGoals } from "@/config/site";
import { compressImage, PENDING_PHOTO_KEY } from "@/lib/images";

const maxBirth = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d.toISOString().slice(0, 10); })();
const STEPS = ["Tu cuenta", "Sobre ti", "Qué buscas", "Tu foto"];

export function RegisterForm() {
  const [state, action] = useActionState(signUp, undefined);
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function next() {
    const f = formRef.current!;
    const fields = f.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[data-step="${step}"] [required], [data-step="${step}"] input, [data-step="${step}"] select`);
    for (const el of fields) if (!el.checkValidity()) { el.reportValidity(); return; }
    if (step === 0 && (f.elements.namedItem("password") as HTMLInputElement).value !== (f.elements.namedItem("password2") as HTMLInputElement).value) {
      setLocalError("Las contraseñas no coinciden"); return;
    }
    setLocalError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  async function onPhoto(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setLocalError("El archivo debe ser una imagen"); return; }
    try {
      const dataUrl = await compressImage(file, 1080, 0.85);
      setPhoto(dataUrl);
      try { localStorage.setItem(PENDING_PHOTO_KEY, dataUrl); } catch { /* sin espacio: se pedirá luego */ }
      setLocalError(null);
    } catch { setLocalError("No se pudo leer la imagen"); }
  }

  return (
    <form ref={formRef} action={action} className="card p-7">
      <h1 className="text-center font-display text-3xl">Crear mi perfil</h1>
      <ol className="mt-5 flex gap-1.5" aria-label="Progreso">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <div className={`h-1.5 rounded-full transition ${i <= step ? "bg-rose-500" : "bg-rose-100"}`} />
            <span className={`mt-1 block text-center text-[11px] ${i === step ? "font-semibold text-rose-700" : "text-ink/40"}`}>{s}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 space-y-4">
        {(localError || state?.error) && <Alert>{localError ?? state?.error}</Alert>}

        <fieldset data-step="0" hidden={step !== 0} className="space-y-4">
          <div><label className="label" htmlFor="display_name">Nombre</label><input className="input" id="display_name" name="display_name" required minLength={2} maxLength={40} autoComplete="given-name" /></div>
          <div><label className="label" htmlFor="email">Correo electrónico</label><input className="input" id="email" name="email" type="email" required autoComplete="email" /></div>
          <div><label className="label" htmlFor="password">Contraseña</label><input className="input" id="password" name="password" type="password" required minLength={8} pattern="(?=.*[A-Za-z])(?=.*\d).{8,}" title="Mínimo 8 caracteres con letras y números" autoComplete="new-password" /><p className="mt-1 text-xs text-ink/50">Mínimo 8 caracteres, con letras y números.</p></div>
          <div><label className="label" htmlFor="password2">Confirmar contraseña</label><input className="input" id="password2" name="password2" type="password" required autoComplete="new-password" /></div>
        </fieldset>

        <fieldset data-step="1" hidden={step !== 1} className="space-y-4">
          <div><label className="label" htmlFor="birthdate">Fecha de nacimiento</label><input className="input" id="birthdate" name="birthdate" type="date" required max={maxBirth} min="1906-01-01" /><p className="mt-1 text-xs text-ink/50">Solo mayores de 18 años. Mostraremos tu edad, nunca la fecha.</p></div>
          <div><label className="label" htmlFor="city">Ciudad</label>
            <select className="input" id="city" name="city" required defaultValue=""><option value="" disabled>Elige tu ciudad</option>{cities.map((c) => <option key={c.name}>{c.name}</option>)}</select>
            <p className="mt-1 text-xs text-ink/50">Solo mostramos la ciudad y una distancia aproximada.</p></div>
          <div><label className="label" htmlFor="gender">Género <span className="font-normal text-ink/40">(opcional)</span></label>
            <select className="input" id="gender" name="gender" defaultValue=""><option value="">Prefiero no decirlo</option>{Object.entries(genders).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        </fieldset>

        <fieldset data-step="2" hidden={step !== 2} className="space-y-4">
          <div><span className="label">Me interesa conocer a</span>
            <div className="flex flex-wrap gap-2">{Object.entries(genders).map(([k, v]) => (
              <label key={k} className="cursor-pointer"><input type="checkbox" name="seeking" value={k} className="peer sr-only" /><span className="chip !px-4 !py-2 ring-rose-400 peer-checked:bg-rose-500 peer-checked:text-white peer-focus-visible:ring-2">{v}</span></label>
            ))}</div><p className="mt-1 text-xs text-ink/50">Si no marcas nada, verás a todo el mundo.</p></div>
          <div><label className="label" htmlFor="relationship_goal">Busco</label>
            <select className="input" id="relationship_goal" name="relationship_goal" defaultValue="unsure">{Object.entries(relationshipGoals).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        </fieldset>

        <fieldset data-step="3" hidden={step !== 3} className="space-y-4">
          <div>
            <span className="label">Fotografía de perfil</span>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/50 p-5 text-center text-sm text-ink/60 hover:border-rose-400">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photo ? <img src={photo} alt="Vista previa de tu foto" className="h-40 w-32 rounded-xl object-cover" /> : <span>Toca para elegir una foto</span>}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
            </label>
            <p className="mt-1 text-xs text-ink/50">Se subirá a tu perfil en cuanto confirmes el correo (por seguridad, no guardamos nada antes). Podrás cambiarla después.</p>
          </div>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="adult" required className="mt-1 accent-rose-600" /> <span>Confirmo que tengo <b>18 años o más</b>.</span></label>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="terms" required className="mt-1 accent-rose-600" /> <span>Acepto los <Link href="/legal/terminos" target="_blank" className="text-rose-600 underline">términos y condiciones</Link>, la <Link href="/legal/privacidad" target="_blank" className="text-rose-600 underline">política de privacidad</Link> y las <Link href="/legal/normas-comunidad" target="_blank" className="text-rose-600 underline">normas de comunidad</Link>.</span></label>
        </fieldset>

        <div className="flex gap-3 pt-2">
          {step > 0 && <button type="button" className="btn btn-ghost flex-1" onClick={() => setStep((s) => s - 1)}>Atrás</button>}
          {step < STEPS.length - 1 ? <button type="button" className="btn btn-primary flex-1" onClick={next}>Continuar</button> : <div className="flex-1"><Submit>Crear mi cuenta</Submit></div>}
        </div>
        <p className="text-center text-sm text-ink/60">¿Ya tienes cuenta? <Link href="/login" className="font-semibold text-rose-600">Inicia sesión</Link></p>
      </div>
    </form>
  );
}
