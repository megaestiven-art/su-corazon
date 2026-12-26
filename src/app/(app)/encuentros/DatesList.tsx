"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { Avatar } from "@/components/app/Avatar";
import { HeartLoader, HeartLogo } from "@/components/HeartLogo";

type Item = { id: string; conversation_id: string; other_id: string; other_name: string; other_photo: string | null; mine: boolean; starts_at: string; place: string; note: string; status: "pending" | "accepted" | "declined" | "cancelled" };

const when = (iso: string) => new Date(iso).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

function label(d: Item, past: boolean) {
  if (d.status === "accepted") return past ? "Realizada" : "Confirmada";
  if (d.status === "declined") return "Rechazada";
  if (d.status === "cancelled") return "Cancelada";
  if (past) return "Sin respuesta";
  return d.mine ? "Esperando respuesta" : "Te lo propone";
}

export function DatesList({ hasConnections }: { hasConnections: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const { toast, refresh } = useAccount();
  const [items, setItems] = useState<Item[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("my_dates");
    if (error) { toast("No se pudieron cargar tus citas", "error"); setItems((x) => x ?? []); return; }
    const list = (data ?? []) as Item[];
    setItems(list);
    const paths = [...new Set(list.map((d) => d.other_photo).filter(Boolean) as string[])];
    if (paths.length) {
      const { data: s } = await supabase.storage.from("profile-photos").createSignedUrls(paths, 3600);
      setUrls(Object.fromEntries((s ?? []).map((x) => [x.path, x.signedUrl])));
    }
  }, [supabase, toast]);
  useEffect(() => { load(); }, [load]);

  async function run(id: string, fn: "respond_date" | "cancel_date", args: Record<string, unknown>, ok: string) {
    setBusy(id);
    const { error } = await supabase.rpc(fn, { date_id: id, ...args });
    setBusy(null);
    toast(error ? error.message : ok, error ? "error" : "ok");
    load(); refresh();
  }

  if (!items) return <HeartLoader label="Cargando tus citas…" />;
  const now = Date.now();
  const isOpen = (d: Item) => new Date(d.starts_at).getTime() > now && (d.status === "pending" || d.status === "accepted");
  const upcoming = items.filter(isOpen).reverse(); // la más próxima primero
  const history = items.filter((d) => !isOpen(d));

  const card = (d: Item, open: boolean) => (
    <li key={d.id} data-testid="date-card" className={`card p-4 ${open ? "" : "opacity-65"}`}>
      <div className="flex items-start gap-4">
        <Link href={`/u/${d.other_id}`} aria-label={`Ver perfil de ${d.other_name}`}><Avatar src={d.other_photo ? urls[d.other_photo] : undefined} name={d.other_name} size={52} /></Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{d.other_name}</p><span className={`chip !text-xs ${d.status === "accepted" ? "!bg-emerald-50 !text-emerald-700" : ""}`}>{label(d, new Date(d.starts_at).getTime() <= now)}</span></div>
          <p className="mt-0.5 text-sm first-letter:uppercase">{when(d.starts_at)}</p>
          <p className="break-words text-sm text-ink/60">{d.place}</p>
          {d.note && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink/60">«{d.note}»</p>}
        </div>
      </div>
      {open && (
        <div className="mt-3 flex flex-wrap gap-2">
          {d.status === "pending" && !d.mine && <>
            <button disabled={busy === d.id} onClick={() => run(d.id, "respond_date", { accept: true }, "¡Cita confirmada!")} className="btn btn-primary text-sm">Aceptar</button>
            <button disabled={busy === d.id} onClick={() => run(d.id, "respond_date", { accept: false }, "Propuesta rechazada")} className="btn btn-ghost text-sm">Rechazar</button>
          </>}
          {(d.status === "accepted" || d.mine) && <button disabled={busy === d.id} onClick={() => { if (confirm("¿Cancelar esta cita? Avisaremos a la otra persona.")) run(d.id, "cancel_date", {}, "Cita cancelada"); }} className="btn btn-ghost text-sm">Cancelar cita</button>}
          <Link href={`/chat/${d.conversation_id}`} className="btn btn-ghost text-sm">Abrir chat</Link>
        </div>
      )}
    </li>
  );

  if (!items.length) return (
    <div className="card mt-6 flex flex-col items-center p-10 text-center">
      <HeartLogo size={48} />
      <p className="mt-3 max-w-sm text-sm text-ink/60">{hasConnections ? "Aún no tienes citas. Propón día, hora y lugar a una de tus conexiones." : "Podrás proponer citas cuando tengas una conexión: los dos tenéis que enviaros un corazón."}</p>
    </div>
  );
  return (
    <div className="mt-5 max-w-2xl space-y-6">
      {upcoming.length > 0 && <section><h2 className="text-sm font-semibold text-ink/60">Próximas</h2><ul className="mt-2 space-y-3">{upcoming.map((d) => card(d, true))}</ul></section>}
      {history.length > 0 && <section><h2 className="text-sm font-semibold text-ink/60">Anteriores</h2><ul className="mt-2 space-y-3">{history.map((d) => card(d, false))}</ul></section>}
      <p className="text-xs text-ink/50">Para la primera cita, quedad en un lugar público y cuéntale a alguien de confianza dónde vas. <Link href="/seguridad" className="underline">Más consejos</Link></p>
    </div>
  );
}
