"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AccountSummary } from "@/lib/types";
import { Celebrate } from "./Celebrate";

type Ctx = {
  me: string; summary: AccountSummary | null; refresh: () => void; toast: (msg: string, kind?: "ok" | "error") => void;
  roses: number | null; setRoses: (n: number) => void; celebrate: (amount: number, title: string) => void;
};
const AccountCtx = createContext<Ctx | null>(null);
export const useAccount = () => useContext(AccountCtx)!;

export function AccountProvider({ me, initial, children }: { me: string; initial: AccountSummary | null; children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [summary, setSummary] = useState(initial);
  const [roses, setRoses] = useState<number | null>(null);
  const [party, setParty] = useState<{ id: number; amount: number; title: string } | null>(null);
  const celebrate = useCallback((amount: number, title: string) => { if (amount > 0) setParty({ id: Date.now(), amount, title }); }, []);
  const endParty = useCallback(() => setParty(null), []);
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: "ok" | "error" }[]>([]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.rpc("my_account_summary");
    if (data) setSummary(data as AccountSummary);
    const r = await supabase.rpc("rose_balance");
    if (typeof r.data === "number") setRoses(r.data);
  }, [supabase]);

  const toast = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  useEffect(() => {
    // tiempo real: nuevas notificaciones (RLS: solo llegan las propias)
    const ch = supabase
      .channel(`notif:${me}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${me}` }, (p) => {
        const n = p.new as { type: string; data?: { preview?: string } };
        if (n.type === "match") toast("¡Tenéis una nueva conexión!");
        else if (n.type === "like") toast("❤️ ¡Alguien quiere conocerte!");
        else if (n.type === "date") toast("Tienes novedades en tus citas");
        else if (n.type === "game") toast("Te han invitado a jugar");
        else if (n.type === "comment") toast("Han respondido a tu comentario");
        else if (n.type === "message" && !location.pathname.startsWith("/chat/")) toast(`Nuevo mensaje: ${n.data?.preview ?? ""}`);
        refresh();
      })
      .subscribe();
    // respaldo si el tiempo real no está disponible + marca de actividad (indicador "en línea")
    // (la petición solo se envía al usar .then: sin él, supabase-js no llega a llamar al servidor)
    const touch = () => { if (!document.hidden) supabase.rpc("touch_activity").then(() => {}); };
    touch();
    // entrada diaria: el servidor decide si corresponde (una vez al día) y suma el regalo de bienvenida la primera vez
    supabase.rpc("claim_daily_login").then(({ data }) => {
      if (!data) return;
      setRoses(data.balance);
      if (data.welcome > 0) celebrate(data.welcome + data.daily, "¡Bienvenida! Tu primer regalo de rositas");
      else if (data.daily > 0) celebrate(data.daily, "Gracias por volver hoy");
    });
    // otras partes de la app avisan cuando el servidor ha sumado rositas (p. ej. fotos de la galería)
    const onRoses = () => refresh();
    window.addEventListener("rositas:changed", onRoses);
    const t1 = setInterval(() => { if (!document.hidden) refresh(); }, 30_000);
    const t2 = setInterval(touch, 120_000);
    // con la pestaña oculta no se consulta nada; al volver se actualiza
    const onVisible = () => { if (!document.hidden) { touch(); refresh(); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => { supabase.removeChannel(ch); clearInterval(t1); clearInterval(t2); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("rositas:changed", onRoses); };
  }, [supabase, me, refresh, toast, celebrate]);

  return (
    <AccountCtx.Provider value={{ me, summary, refresh, toast, roses, setRoses, celebrate }}>
      {children}
      {party && <Celebrate key={party.id} amount={party.amount} title={party.title} onDone={endParty} />}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pop-in pointer-events-auto flex items-center gap-2 rounded-full px-5 py-3 text-sm shadow-lg ${t.kind === "error" ? "bg-ink text-white" : "bg-white text-ink"}`}>
            {t.kind === "ok" && <svg width="16" height="16" viewBox="0 0 100 100"><path d="M50 88C24 69 7 53 7 33 7 19 18 9 31 9c8.6 0 15.2 4.4 19 11.2C53.8 13.4 60.4 9 69 9c13 0 24 10 24 24 0 20-17 36-43 55Z" fill="#e3001b" /></svg>}
            {t.msg}
          </div>
        ))}
      </div>
    </AccountCtx.Provider>
  );
}
