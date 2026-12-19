"use client";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { reportReasons } from "@/config/site";

export function ReportDialog({ target, name, conversation, onClose, onDone }: { target: string; name: string; conversation?: string; onClose: () => void; onDone: (blocked: boolean) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [reason, setReason] = useState<keyof typeof reportReasons>("fake");
  const [details, setDetails] = useState("");
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true); setError(null);
    const { error } = await supabase.rpc("report_user", { target, reason, details: details || null, conversation: conversation ?? null, message: null });
    if (error) { setError(error.message); setBusy(false); return; }
    if (block) await supabase.rpc("block_user", { target });
    setBusy(false); onDone(block);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`Denunciar a ${name}`} className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/50 p-0 backdrop-blur-sm sm:items-center sm:p-4 fade-in" onClick={onClose}>
      <div className="card w-full max-w-md rounded-b-none p-6 sm:rounded-b-3xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-2xl">Denunciar a {name}</h2>
        <p className="mt-1 text-sm text-ink/60">Nuestro equipo revisará la denuncia. {name} no sabrá que has sido tú.</p>
        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <div className="mt-4 space-y-2">{Object.entries(reportReasons).map(([k, v]) => (
          <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${reason === k ? "border-rose-400 bg-rose-50" : "border-ink/10"}`}>
            <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k as keyof typeof reportReasons)} className="accent-rose-600" />{v}
          </label>
        ))}</div>
        <textarea className="input mt-3 min-h-20" maxLength={1000} placeholder="Detalles (opcional)" value={details} onChange={(e) => setDetails(e.target.value)} />
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} className="accent-rose-600" />Bloquear también a {name}</label>
        {reason === "scam" && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Recuerda: nunca envíes dinero, códigos ni datos bancarios a alguien que has conocido aquí.</p>}
        <div className="mt-5 flex gap-3"><button onClick={onClose} className="btn btn-ghost flex-1">Cancelar</button><button onClick={send} disabled={busy} className="btn btn-primary flex-1">Enviar denuncia</button></div>
      </div>
    </div>
  );
}
