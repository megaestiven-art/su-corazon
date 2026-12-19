"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressToBlob, randomName } from "@/lib/images";
import { IconShield } from "@/components/app/Icons";

export function Verification({ me, verified, hasPhoto, lastStatus, gesture }: { me: string; verified: boolean; hasPhoto: boolean; lastStatus: string | null; gesture: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(lastStatus === "pending" ? "sent" : "idle");

  async function pick(f?: File) {
    if (!f) return;
    const b = await compressToBlob(f, 1280, 0.85);
    setBlob(b); setPreview(URL.createObjectURL(b));
  }
  async function send() {
    if (!blob) return;
    setState("sending");
    const path = `${me}/${randomName()}`;
    const up = await supabase.storage.from("verification").upload(path, blob, { contentType: "image/jpeg" });
    if (up.error) return setState("error");
    const { error } = await supabase.from("verification_requests").insert({ user_id: me, selfie_path: path, gesture });
    setState(error ? "error" : "sent");
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="card p-7 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-50 text-sky-600"><IconShield size={28} /></span>
        <h1 className="mt-4 font-display text-3xl">Verifica tus fotos</h1>
        {verified ? <p className="mt-3 text-emerald-700">✓ Tu perfil ya está verificado.</p>
          : !hasPhoto ? <p className="mt-3 text-sm text-ink/60">Primero sube al menos una foto a tu perfil. <Link href="/perfil" className="font-semibold text-rose-600">Ir a mi perfil</Link></p>
          : state === "sent" ? <p className="mt-3 text-sm text-ink/70">Hemos recibido tu selfie. Una persona del equipo la comparará con tus fotos y te avisaremos con una notificación.</p>
          : (
            <>
              <p className="mt-3 text-sm text-ink/60">Hazte un selfie ahora haciendo este gesto. Lo comparamos con las fotos de tu perfil; el selfie solo lo ve el equipo de moderación y nunca se publica.</p>
              <p className="mt-5 rounded-2xl bg-rose-50 p-4 font-semibold text-rose-700">{gesture}</p>
              <label className="mt-5 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-rose-200 p-5 text-sm text-ink/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {preview ? <img src={preview} alt="Tu selfie" className="h-56 rounded-xl object-cover" /> : "Hacer o elegir selfie"}
                <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              {state === "error" && <p className="mt-3 text-sm text-rose-600">No se pudo enviar. Inténtalo de nuevo.</p>}
              <button onClick={send} disabled={!blob || state === "sending"} className="btn btn-primary mt-5 w-full">{state === "sending" ? "Enviando…" : "Enviar para verificación"}</button>
              {lastStatus === "rejected" && <p className="mt-3 text-xs text-ink/50">Tu solicitud anterior no se pudo aprobar. Asegúrate de que se vea bien tu cara y el gesto.</p>}
            </>
          )}
      </div>
    </div>
  );
}
