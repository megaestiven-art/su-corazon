"use client";
import { useActionState, useEffect, useState } from "react";
import { PhotoManager } from "@/components/app/PhotoManager";
import { HeartLogo } from "@/components/HeartLogo";
import { Alert, Submit } from "@/components/ui/FormBits";
import { PENDING_PHOTO_KEY } from "@/lib/images";
import { saveIntro, skipOnboarding } from "./actions";

export function Onboarding({ me, name }: { me: string; name: string }) {
  const [count, setCount] = useState(0);
  const [pending, setPending] = useState<Blob | null>(null);
  const [state, action] = useActionState(saveIntro, undefined);

  useEffect(() => {
    // foto elegida durante el registro (guardada solo en este navegador hasta confirmar el correo)
    const data = localStorage.getItem(PENDING_PHOTO_KEY);
    if (data) {
      localStorage.removeItem(PENDING_PHOTO_KEY);
      fetch(data).then((r) => r.blob()).then(setPending);
    }
  }, []);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="glow-ring mx-auto w-fit"><HeartLogo size={56} animated className="heart-glow" /></div>
        <h1 className="mt-5 font-display text-4xl">¡Hola, {name}!</h1>
        <p className="mt-2 text-ink/60">Tu correo está confirmado. Dos pasos más y empiezas a conocer gente.</p>
      </div>
      <section className="card p-6">
        <h2 className="font-semibold">1. Tus fotos</h2>
        <p className="mb-4 text-sm text-ink/60">Necesitas al menos una foto para aparecer en Descubrir. Que se te vea la cara, sin gafas de sol.</p>
        <PhotoManager me={me} onChange={setCount} initialBlob={pending} />
      </section>
      <form action={action} className="card space-y-4 p-6">
        <h2 className="font-semibold">2. Preséntate</h2>
        {state?.error && <Alert>{state.error}</Alert>}
        <div><label className="label" htmlFor="bio">Sobre mí</label><textarea id="bio" name="bio" className="input min-h-28" maxLength={500} placeholder="¿Qué te hace feliz un domingo?" /></div>
        <div><label className="label" htmlFor="interests">Intereses <span className="font-normal text-ink/40">(separados por comas)</span></label><input id="interests" name="interests" className="input" placeholder="Viajar, cocina, senderismo" /></div>
        <Submit>{count ? "Empezar a descubrir" : "Guardar (añade una foto para aparecer)"}</Submit>
      </form>
      <form action={skipOnboarding} className="text-center"><button className="text-sm text-ink/50 underline">Hacerlo más tarde</button></form>
    </div>
  );
}
