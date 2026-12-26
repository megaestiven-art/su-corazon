"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";

function Msg({ m }: { m: { kind: "ok" | "error"; text: string } | null }) {
  if (!m) return null;
  return <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-sm ${m.kind === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{m.text}</p>;
}

export function AccountForms({ email }: { email: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [m1, setM1] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [m2, setM2] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  async function changeEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get("email") as string;
    const { error } = await supabase.auth.updateUser({ email: v }, { emailRedirectTo: `${location.origin}/auth/callback?next=/ajustes` });
    setM1(error ? { kind: "error", text: "No se pudo cambiar el correo" } : { kind: "ok", text: "Te hemos enviado enlaces de confirmación. El cambio se aplica al confirmarlo." });
  }
  async function changePw(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const cur = f.get("current") as string, p = f.get("password") as string;
    if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) return setM2({ kind: "error", text: "Mínimo 8 caracteres con letras y números" });
    if (p !== f.get("password2")) return setM2({ kind: "error", text: "Las contraseñas no coinciden" });
    const re = await supabase.auth.signInWithPassword({ email, password: cur });
    if (re.error) return setM2({ kind: "error", text: "La contraseña actual no es correcta" });
    const { error } = await supabase.auth.updateUser({ password: p });
    setM2(error ? { kind: "error", text: "No se pudo cambiar la contraseña" } : { kind: "ok", text: "Contraseña actualizada" });
    if (!error) form.reset();
  }
  return (
    <section className="card space-y-6 p-6">
      <form onSubmit={changeEmail}>
        <h2 className="text-lg font-semibold">Correo electrónico</h2>
        <div className="mt-3 flex gap-2"><input name="email" type="email" required defaultValue={email} className="input" aria-label="Correo" /><button className="btn btn-ghost shrink-0">Cambiar</button></div>
        <Msg m={m1} />
      </form>
      <form onSubmit={changePw} className="space-y-3 border-t border-rose-50 pt-5">
        <h2 className="text-lg font-semibold">Contraseña</h2>
        <input name="current" type="password" required placeholder="Contraseña actual" className="input" autoComplete="current-password" />
        <input name="password" type="password" required placeholder="Nueva contraseña" className="input" autoComplete="new-password" />
        <input name="password2" type="password" required placeholder="Repite la nueva contraseña" className="input" autoComplete="new-password" />
        <button className="btn btn-ghost">Cambiar contraseña</button>
        <Msg m={m2} />
      </form>
    </section>
  );
}

export function PhoneVerify({ verified, phone }: { verified: boolean; phone: string }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [value, setValue] = useState(phone ? `+${phone}` : "+34");
  const [code, setCode] = useState("");
  const [m, setM] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  async function send() {
    if (!/^\+\d{8,15}$/.test(value.replace(/\s/g, ""))) return setM({ kind: "error", text: "Formato internacional, p. ej. +34600111222" });
    const { error } = await supabase.auth.updateUser({ phone: value.replace(/\s/g, "") });
    if (error) return setM({ kind: "error", text: /provider|sms|twilio|disabled/i.test(error.message) ? "La verificación por SMS aún no está activada en este servidor (requiere configurar un proveedor de SMS)." : error.message });
    setStep("code"); setM({ kind: "ok", text: "Te hemos enviado un código por SMS." });
  }
  async function verify() {
    const { error } = await supabase.auth.verifyOtp({ phone: value.replace(/\s/g, ""), token: code, type: "phone_change" });
    if (error) return setM({ kind: "error", text: "Código incorrecto o caducado" });
    setM({ kind: "ok", text: "¡Teléfono verificado!" }); router.refresh();
  }
  return (
    <section id="telefono" className="card p-6">
      <h2 className="text-lg font-semibold">Verificación de teléfono</h2>
      {verified ? <p className="mt-2 text-sm text-emerald-700">✓ Tu teléfono está verificado. Nunca se muestra en tu perfil.</p> : (
        <>
          <p className="mt-1 text-sm text-ink/60">Aumenta la confianza en tu perfil. Tu número nunca será visible para otras personas.</p>
          {step === "phone" ? (
            <div className="mt-3 flex gap-2"><input className="input" value={value} onChange={(e) => setValue(e.target.value)} inputMode="tel" aria-label="Teléfono" /><button onClick={send} className="btn btn-ghost shrink-0">Enviar código</button></div>
          ) : (
            <div className="mt-3 flex gap-2"><input className="input" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} placeholder="Código de 6 dígitos" aria-label="Código" /><button onClick={verify} className="btn btn-primary shrink-0">Verificar</button></div>
          )}
        </>
      )}
      <Msg m={m} />
    </section>
  );
}

export function PrivacyToggles({ me, visits, hidden, invisible }: { me: string; visits: boolean; hidden: boolean; invisible: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const { toast } = useAccount();
  const [v, setV] = useState({ show_profile_visits: visits, hide_from_discovery: hidden, invisible_mode: invisible });
  async function set(k: keyof typeof v, val: boolean) {
    setV((s) => ({ ...s, [k]: val }));
    const { error } = await supabase.from("profiles").update({ [k]: val }).eq("id", me);
    if (error) setV((s) => ({ ...s, [k]: !val }));
    toast(error ? "No se pudo guardar" : "Preferencia guardada", error ? "error" : "ok");
  }
  const Row = ({ k, title, desc }: { k: keyof typeof v; title: string; desc: string }) => (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span><span className="block text-sm font-semibold">{title}</span><span className="text-xs text-ink/55">{desc}</span></span>
      <input type="checkbox" role="switch" checked={v[k]} onChange={(e) => set(k, e.target.checked)} className="peer sr-only" />
      <span className="relative mt-1 h-6 w-11 shrink-0 rounded-full bg-ink/15 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-rose-500 peer-checked:after:translate-x-5" />
    </label>
  );
  return (
    <section className="card divide-y divide-rose-50 p-6">
      <h2 className="pb-2 text-lg font-semibold">Privacidad y notificaciones</h2>
      <Row k="invisible_mode" title="Modo invisible" desc="Nadie verá si estás en línea, activo o escribiendo. Sigues apareciendo en Descubrir y Encuentros, y tus mensajes se siguen marcando como leídos." />
      <Row k="show_profile_visits" title="Visitas al perfil" desc="Recibe un aviso cuando alguien visite tu perfil (y deja que otros lo sepan cuando visitas el suyo)." />
      <Row k="hide_from_discovery" title="Pausar mi perfil" desc="Dejas de aparecer en Descubrir. Tus conexiones y chats se mantienen." />
    </section>
  );
}

export function BlockedList({ me, list }: { me: string; list: { id: string; name: string; at: string }[] }) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState(list);
  async function unblock(id: string) {
    await supabase.from("blocks").delete().eq("blocker_id", me).eq("blocked_id", id);
    setItems((x) => x.filter((i) => i.id !== id));
  }
  return (
    <section className="card p-6">
      <h2 className="text-lg font-semibold">Personas bloqueadas</h2>
      {items.length ? <ul className="mt-3 divide-y divide-rose-50">{items.map((b) => (
        <li key={b.id} className="flex items-center justify-between py-2.5 text-sm"><span>{b.name} <span className="text-xs text-ink/40">· {new Date(b.at).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" })}</span></span><button onClick={() => unblock(b.id)} className="text-rose-600">Desbloquear</button></li>
      ))}</ul> : <p className="mt-2 text-sm text-ink/55">No has bloqueado a nadie.</p>}
    </section>
  );
}

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirm] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function del() {
    setBusy(true); setError(null);
    const r = await fetch("/api/cuenta/eliminar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm: confirmText, password: pw }) });
    const j = await r.json().catch(() => ({}));
    if (j.ok) { location.href = "/?cuenta=eliminada"; return; }
    setError(j.error ?? "No se pudo eliminar"); setBusy(false);
  }
  return (
    <section className="card border border-rose-200 p-6">
      <h2 className="text-lg font-semibold text-rose-700">Eliminar cuenta</h2>
      <p className="mt-1 text-sm text-ink/60">Se borrarán de forma definitiva tu perfil, fotos, coincidencias y mensajes, y se cancelará tu suscripción. No se puede deshacer.</p>
      {!open ? <button onClick={() => setOpen(true)} className="btn mt-4 border border-rose-300 text-rose-700">Quiero eliminar mi cuenta</button> : (
        <div className="mt-4 space-y-3">
          <input className="input" placeholder="Escribe ELIMINAR" value={confirmText} onChange={(e) => setConfirm(e.target.value)} aria-label="Confirmación" />
          <input className="input" type="password" placeholder="Tu contraseña" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Contraseña" />
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <button onClick={del} disabled={busy || confirmText !== "ELIMINAR" || !pw} className="btn bg-rose-600 text-white">{busy ? "Eliminando…" : "Eliminar definitivamente"}</button>
        </div>
      )}
    </section>
  );
}
