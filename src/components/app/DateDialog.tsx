"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type DateTarget = { conversationId: string; name: string };

/** Valor para <input type="datetime-local"> en la hora del dispositivo. */
function localValue(d: Date) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Proponer una cita (día, hora y lugar) a una persona con la que ya hay conexión. */
export function DateDialog({ targets, onClose, onDone }: { targets: DateTarget[]; onClose: () => void; onDone: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [min] = useState(() => localValue(new Date(Date.now() + 30 * 60_000)));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    const { error: err } = await supabase.rpc("propose_date", {
      conv: f.get("conv") as string, starts: new Date(f.get("starts") as string).toISOString(), place: f.get("place") as string, note: f.get("note") as string,
    });
    setBusy(false);
    if (err) return setError(err.message.includes("Demasiadas") ? "Has enviado muchas propuestas. Inténtalo más tarde." : err.message);
    onDone();
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="date-title" className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center fade-in" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="card max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-b-none p-6 sm:rounded-b-3xl">
        <h2 id="date-title" className="font-display text-2xl">Proponer una cita{targets.length === 1 && ` a ${targets[0].name}`}</h2>
        {targets.length === 1 ? <input type="hidden" name="conv" value={targets[0].conversationId} /> : (
          <div><label className="label" htmlFor="date-conv">Con quién</label><select id="date-conv" name="conv" className="input">{targets.map((t) => <option key={t.conversationId} value={t.conversationId}>{t.name}</option>)}</select></div>
        )}
        <div><label className="label" htmlFor="date-starts">Día y hora</label><input id="date-starts" name="starts" type="datetime-local" required min={min} className="input" /></div>
        <div><label className="label" htmlFor="date-place">Lugar</label><input id="date-place" name="place" required minLength={2} maxLength={120} className="input" placeholder="Una cafetería, un museo…" /><p className="mt-1 text-xs text-ink/50">Mejor un lugar público. No pongas tu domicilio.</p></div>
        <div><label className="label" htmlFor="date-note">Nota <span className="font-normal text-ink/40">(opcional)</span></label><textarea id="date-note" name="note" maxLength={300} className="input min-h-20" /></div>
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <div className="flex gap-3"><button type="button" onClick={onClose} className="btn btn-ghost flex-1 text-sm">Cancelar</button><button disabled={busy} className="btn btn-primary flex-1 text-sm">Enviar propuesta</button></div>
      </form>
    </div>
  );
}
