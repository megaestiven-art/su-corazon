"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { PersonCard } from "@/components/app/PersonCard";
import { HeartLoader, HeartLogo } from "@/components/HeartLogo";
import { IconPin } from "@/components/app/Icons";
import { cities } from "@/config/site";

type Row = { id: string; display_name: string; age: number; city: string; distance_km: number; bio: string; interests: string[]; main_photo_path: string | null; photo_verified: boolean; is_demo: boolean; recently_active: boolean; liked: boolean };

// Distancia aproximada para elegir la ciudad más próxima. Solo se usa en el navegador:
// al servidor únicamente se envía el centro de esa ciudad, nunca las coordenadas reales.
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function Nearby({ myCity, ageMin, ageMax, myPhoto }: { myCity: string; ageMin: number; ageMax: number; myPhoto?: string }) {
  const supabase = useMemo(() => createClient(), []);
  const { toast } = useAccount();
  const [city, setCity] = useState(myCity);
  const [radius, setRadius] = useState(50);
  const [active, setActive] = useState<number | "">("");
  const [ages, setAges] = useState({ min: ageMin, max: ageMax });
  const [rows, setRows] = useState<Row[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [locating, setLocating] = useState(false);

  const load = useCallback(async () => {
    const c = cities.find((x) => x.name === city) ?? cities[0];
    setRows(null);
    const { data, error } = await supabase.rpc("nearby_profiles", { center_lat: c.lat, center_lon: c.lon, max_km: radius, active_hours: active || null, min_age: ages.min, max_age: ages.max });
    if (error) { toast(error.message, "error"); setRows([]); return; }
    const list = (data ?? []) as Row[];
    setRows(list);
    const paths = list.map((p) => p.main_photo_path).filter(Boolean) as string[];
    if (paths.length) {
      const { data: s } = await supabase.storage.from("profile-photos").createSignedUrls(paths, 3600);
      setUrls(Object.fromEntries((s ?? []).map((x) => [x.path, x.signedUrl])));
    }
  }, [supabase, city, radius, active, ages, toast]);

  useEffect(() => { load(); }, [load]);

  function locate() {
    if (!("geolocation" in navigator)) return toast("Tu navegador no permite la ubicación. Elige tu ciudad.", "error");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        const nearest = [...cities].sort((a, b) => km(here, a) - km(here, b))[0];
        setLocating(false); setCity(nearest.name);
        toast(`Mostrando personas cerca de ${nearest.name}`);
      },
      () => { setLocating(false); toast("No has permitido la ubicación. Puedes elegir tu ciudad manualmente.", "error"); },
      { enableHighAccuracy: false, maximumAge: 600_000, timeout: 10_000 },
    );
  }

  return (
    <div>
      <h1 className="font-display text-3xl">CERCA DE TI <span className="text-rose-600">❤️</span></h1>
      <p className="mt-1 text-sm text-ink/60">Solo mostramos la ciudad y una distancia aproximada. Nunca compartimos ubicaciones exactas.</p>

      <div className="card mt-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <div><label className="label" htmlFor="city">Ciudad</label><select id="city" className="input" value={city} onChange={(e) => setCity(e.target.value)}>{cities.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
        <div><label className="label" htmlFor="radius">Distancia</label><select id="radius" className="input" value={radius} onChange={(e) => setRadius(+e.target.value)}>{[10, 25, 50, 100, 250, 1000].map((r) => <option key={r} value={r}>{r >= 1000 ? "Toda España" : `Hasta ${r} km`}</option>)}</select></div>
        <div><label className="label" htmlFor="active">Actividad</label><select id="active" className="input" value={active} onChange={(e) => setActive(e.target.value ? +e.target.value : "")}><option value="">Cualquiera</option><option value={1}>Activos ahora</option><option value={24}>Activos hoy</option><option value={168}>Esta semana</option></select></div>
        <div><span className="label">Edad: {ages.min}–{ages.max}</span><div className="flex gap-2"><input aria-label="Edad mínima" type="number" min={18} max={100} className="input !px-2" value={ages.min} onChange={(e) => setAges((a) => ({ ...a, min: Math.max(18, +e.target.value || 18) }))} /><input aria-label="Edad máxima" type="number" min={18} max={100} className="input !px-2" value={ages.max} onChange={(e) => setAges((a) => ({ ...a, max: Math.min(100, +e.target.value || 100) }))} /></div></div>
        <button onClick={locate} disabled={locating} className="btn btn-ghost text-sm"><IconPin size={18} />{locating ? "Buscando…" : "Usar mi ubicación"}</button>
      </div>
      <p className="mt-2 text-xs text-ink/45">«Usar mi ubicación» es voluntario: tu navegador te pedirá permiso y solo usamos el centro de la ciudad más cercana.</p>

      {rows === null ? <HeartLoader label="Buscando personas cerca…" /> : rows.length ? (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {rows.map((p) => <PersonCard key={p.id} myPhoto={myPhoto} p={{ ...p, photo: p.main_photo_path ? urls[p.main_photo_path] : undefined }} />)}
        </div>
      ) : (
        <div className="card mt-6 flex flex-col items-center p-10 text-center"><HeartLogo size={48} /><p className="mt-3 max-w-sm text-sm text-ink/60">No hay personas con estos filtros. Prueba a ampliar la distancia o la edad.</p></div>
      )}
    </div>
  );
}
