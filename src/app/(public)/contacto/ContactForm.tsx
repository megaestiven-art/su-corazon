"use client";
import { useState } from "react";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const r = await fetch("/api/contacto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setState("ok"); e.currentTarget.reset(); } else { setState("error"); setErr(j.error ?? "No se pudo enviar"); }
  }
  if (state === "ok") return <p className="card p-8 text-center">¡Gracias! Hemos recibido tu mensaje y te responderemos lo antes posible.</p>;
  return (
    <form onSubmit={submit} className="card space-y-4 p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="name">Nombre</label><input id="name" name="name" className="input" required minLength={2} maxLength={80} /></div>
        <div><label className="label" htmlFor="email">Correo</label><input id="email" name="email" type="email" className="input" required /></div>
      </div>
      <div><label className="label" htmlFor="subject">Asunto</label><input id="subject" name="subject" className="input" required minLength={2} maxLength={120} /></div>
      <div><label className="label" htmlFor="body">Mensaje</label><textarea id="body" name="body" className="input min-h-32" required minLength={10} maxLength={3000} /></div>
      {/* trampa anti-bots: los humanos no la ven */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state === "error" && <p role="alert" className="text-sm text-rose-600">{err}</p>}
      <button disabled={state === "sending"} className="btn btn-primary w-full">{state === "sending" ? "Enviando…" : "Enviar mensaje"}</button>
      <p className="text-xs text-ink/45">Usaremos tus datos solo para responderte. Consulta la política de privacidad.</p>
    </form>
  );
}
