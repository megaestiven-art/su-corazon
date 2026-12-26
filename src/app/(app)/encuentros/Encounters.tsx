"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { PersonCard } from "@/components/app/PersonCard";
import { DateDialog, type DateTarget } from "@/components/app/DateDialog";
import { HeartLoader, HeartLogo } from "@/components/HeartLogo";
import { DatesList } from "./DatesList";

type Row = {
  id: string; display_name: string; age: number; city: string; distance_km: number | null; bio: string; interests: string[]; main_photo_path: string | null;
  photo_verified: boolean; is_demo: boolean; recently_active: boolean; liked: boolean; conversation_id: string | null;
};
type Tab = "personas" | "citas";
const clampAge = (v: string, fallback: number) => Math.min(100, Math.max(18, Math.round(+v) || fallback));

export function Encounters({ initialTab, connections, ageMin, ageMax, myPhoto }: { initialTab: Tab; connections: DateTarget[]; ageMin: number; ageMax: number; myPhoto?: string }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [proposing, setProposing] = useState(false);
  const [version, setVersion] = useState(0);
  const go = (t: Tab) => { setTab(t); window.history.replaceState(null, "", t === "citas" ? "/encuentros?tab=citas" : "/encuentros"); };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Encuentros</h1>
          <p className="mt-1 text-sm text-ink/60">Personas compatibles contigo, de más cerca a más lejos, y las citas que preparéis.</p>
        </div>
        {tab === "citas" && connections.length > 0 && <button onClick={() => setProposing(true)} className="btn btn-primary text-sm">Proponer una cita</button>}
      </div>
      <div role="tablist" aria-label="Encuentros" className="mt-5 flex gap-2">
        {([["personas", "Personas"], ["citas", "Mis citas"]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)} className={`chip !px-5 !py-2 ${tab === k ? "!bg-rose-500 !text-white" : ""}`}>{label}</button>
        ))}
      </div>
      {tab === "personas" ? <People ageMin={ageMin} ageMax={ageMax} myPhoto={myPhoto} /> : <DatesList key={version} hasConnections={connections.length > 0} />}
      {proposing && <DateDialog targets={connections} onClose={() => setProposing(false)} onDone={() => { setProposing(false); setVersion((v) => v + 1); }} />}
    </div>
  );
}

function People({ ageMin, ageMax, myPhoto }: { ageMin: number; ageMax: number; myPhoto?: string }) {
  const supabase = useMemo(() => createClient(), []);
  const { toast } = useAccount();
  // el texto de los campos se guarda aparte para poder escribir con libertad; se aplica al salir del campo
  const [draft, setDraft] = useState({ min: String(ageMin), max: String(Math.min(100, ageMax)) });
  const [ages, setAges] = useState({ min: ageMin, max: Math.min(100, ageMax) });
  const [rows, setRows] = useState<Row[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});

  const load = useCallback(async (signal: { stale: boolean }) => {
    setRows(null);
    const { data, error } = await supabase.rpc("encounter_profiles", { min_age: ages.min, max_age: ages.max });
    if (signal.stale) return;
    if (error) { toast("No se pudieron cargar los encuentros. Inténtalo de nuevo.", "error"); setRows([]); return; }
    const list = (data ?? []) as Row[];
    const paths = list.map((p) => p.main_photo_path).filter(Boolean) as string[];
    if (paths.length) {
      const { data: s } = await supabase.storage.from("profile-photos").createSignedUrls(paths, 3600);
      if (signal.stale) return;
      setUrls(Object.fromEntries((s ?? []).map((x) => [x.path, x.signedUrl])));
    }
    setRows(list);
  }, [supabase, ages, toast]);

  useEffect(() => { const signal = { stale: false }; load(signal); return () => { signal.stale = true; }; }, [load]);

  function apply() {
    const a = clampAge(draft.min, 18), b = clampAge(draft.max, 100);
    const next = { min: Math.min(a, b), max: Math.max(a, b) };
    setDraft({ min: String(next.min), max: String(next.max) });
    if (next.min !== ages.min || next.max !== ages.max) setAges(next);
  }

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink/70">
        <span>Edad de</span>
        <input aria-label="Edad mínima" type="number" min={18} max={100} className="input !w-20 !px-3 !py-2" value={draft.min} onChange={(e) => setDraft((d) => ({ ...d, min: e.target.value }))} onBlur={apply} />
        <span>a</span>
        <input aria-label="Edad máxima" type="number" min={18} max={100} className="input !w-20 !px-3 !py-2" value={draft.max} onChange={(e) => setDraft((d) => ({ ...d, max: e.target.value }))} onBlur={apply} />
        <button className="sr-only">Aplicar</button>
      </form>
      {rows === null ? <HeartLoader label="Buscando encuentros…" /> : rows.length ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {rows.map((p) => <PersonCard key={p.id} myPhoto={myPhoto} p={{ ...p, photo: p.main_photo_path ? urls[p.main_photo_path] : undefined }} />)}
        </div>
      ) : (
        <div className="card mt-6 flex flex-col items-center p-10 text-center">
          <HeartLogo size={48} /><p className="mt-3 max-w-sm text-sm text-ink/60">Todavía no hay personas compatibles en este rango de edad. Amplíalo o revisa a quién quieres ver en los filtros de Descubrir.</p>
          <Link href="/descubrir" className="btn btn-ghost mt-5">Ir a Descubrir</Link>
        </div>
      )}
    </>
  );
}
