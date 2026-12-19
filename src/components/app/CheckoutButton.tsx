"use client";
import { useState } from "react";

export function CheckoutButton({ plan, className = "btn-primary" }: { plan: "premium" | "vip"; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true); setError(null);
    const r = await fetch("/api/stripe/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan }) });
    const j = await r.json().catch(() => ({}));
    if (j.url) { location.href = j.url; return; }
    setError(j.error ?? "No se pudo iniciar el pago"); setBusy(false);
  }
  return (
    <div>
      <button onClick={go} disabled={busy} className={`btn w-full ${className}`}>{busy ? "Abriendo pago seguro…" : `Elegir ${plan === "vip" ? "VIP" : "Premium"}`}</button>
      {error && <p role="alert" className="mt-2 text-center text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export function PortalButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    const r = await fetch("/api/stripe/portal", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    if (j.url) { location.href = j.url; return; }
    setError(j.error ?? "No disponible"); setBusy(false);
  }
  return <div><button onClick={go} disabled={busy} className="btn btn-ghost">Gestionar suscripción y facturas</button>{error && <p className="mt-2 text-xs text-rose-600">{error}</p>}</div>;
}
