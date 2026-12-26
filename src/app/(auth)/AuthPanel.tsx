"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { signIn, quickSignUp, requestEmailCode, verifyEmailCode, requestPhoneCode, verifyPhoneCode, type CodeState } from "./actions";
import { Alert, Submit } from "@/components/ui/FormBits";
import { MostrarContrasena } from "./MostrarContrasena";
import type { Providers } from "@/lib/auth-providers";

type Tab = "entrar" | "registro" | "telefono";
const TABS: { id: Tab; label: string }[] = [
  { id: "entrar", label: "Entrar" },
  { id: "registro", label: "Registro" },
  { id: "telefono", label: "Teléfono" },
];

export function AuthPanel({ initial, next = "/inicio", linkError = false, providerError = false, confirmed = false, providers }: { initial: Tab; next?: string; linkError?: boolean; providerError?: boolean; confirmed?: boolean; providers: Providers }) {
  const [tab, setTab] = useState<Tab>(initial);
  const top = useRef<HTMLDivElement>(null);
  // el botón de teléfono está debajo del formulario: hay que llevar la vista hasta él
  function openPhone() {
    setTab("telefono");
    requestAnimationFrame(() => {
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      document.getElementById("phone")?.focus({ preventScroll: true });
    });
  }
  return (
    <div ref={top} className="card scroll-mt-4 p-5 sm:p-7">
      <div role="tablist" aria-label="Opciones de acceso" className="mb-6 grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-black/30 p-1">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`min-h-11 rounded-xl text-sm font-semibold transition ${tab === t.id ? "bg-gradient-to-r from-cyan-400/20 to-violet-500/25 text-ink shadow-[inset_0_0_0_1px_rgb(0_240_255/.35)]" : "text-ink/55 hover:text-ink"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {confirmed && tab === "entrar" && <div className="mb-4"><Alert kind="ok">Correo confirmado. Ya puedes iniciar sesión.</Alert></div>}
      {linkError && <div className="mb-4"><Alert>El enlace no es válido o ha caducado. Pide un código nuevo.</Alert></div>}
      {providerError && <div className="mb-4"><Alert>No se ha completado el acceso con ese servicio. Inténtalo de nuevo o entra con tu correo.</Alert></div>}
      <div key={tab} className="fade-in">
        {tab === "entrar" && <LoginTab next={next} />}
        {tab === "registro" && <RegisterTab />}
        {tab === "telefono" && <PhoneTab enabled={providers.phone} />}
      </div>
      <Social providers={providers} onPhone={openPhone} next={next} />
    </div>
  );
}

/* ---------------- Entrar: contraseña o código temporal ---------------- */
function LoginTab({ next }: { next: string }) {
  const [withCode, setWithCode] = useState(false);
  const [state, action] = useActionState(signIn, undefined);
  if (withCode) return (<><EmailCode mode="login" /><button type="button" onClick={() => setWithCode(false)} className="mt-3 min-h-11 w-full text-sm text-cyan-300">Entrar con mi contraseña</button></>);
  return (
    <form action={action} className="space-y-4">
      <div><h1 className="font-display text-3xl font-semibold">Bienvenido de nuevo</h1><p className="mt-1 text-sm text-ink/60">Entra con tu correo o tu móvil y tu contraseña.</p></div>
      {state?.error && <Alert>{state.error}</Alert>}
      <input type="hidden" name="next" value={next} />
      <div><label className="label" htmlFor="email">Correo o móvil</label><input className="input" id="email" name="email" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" required placeholder="tu@correo.com o +34 612 345 678" defaultValue={state?.fields?.email} /></div>
      <div>
        <div className="flex items-center justify-between"><label className="label" htmlFor="password">Contraseña</label><Link href="/recuperar" className="mb-1 text-xs text-cyan-300 hover:underline">¿La has olvidado?</Link></div>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
        <MostrarContrasena target="password" />
      </div>
      <Submit>Entrar</Submit>
      <button type="button" onClick={() => setWithCode(true)} className="min-h-11 w-full text-sm text-cyan-300">Sin contraseña: envíame una contraseña temporal</button>
    </form>
  );
}

/* ---------------- Registro: correo + contraseña (o contraseña temporal por correo) ---------------- */
function RegisterTab() {
  const [withCode, setWithCode] = useState(false);
  const [state, action] = useActionState(quickSignUp, undefined);
  if (withCode) return (<><EmailCode mode="registro" /><button type="button" onClick={() => setWithCode(false)} className="mt-3 min-h-11 w-full text-sm text-cyan-300">Crear cuenta con contraseña</button></>);
  return (
    <form action={action} className="space-y-4">
      <div><h1 className="font-display text-3xl font-semibold">Crea tu cuenta</h1><p className="mt-1 text-sm text-ink/60">Con tu correo y una contraseña. Tu móvil podrá guardarla para entrar siempre directo.</p></div>
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.ok && <Alert kind="ok">{state.ok}</Alert>}
      <div><label className="label" htmlFor="r-email">Correo electrónico</label><input className="input" id="r-email" name="email" type="email" inputMode="email" autoComplete="username" required defaultValue={state?.fields?.email} placeholder="tu@correo.com" /></div>
      <div><label className="label" htmlFor="r-alias">Nombre o alias <span className="font-normal text-ink/45">(opcional)</span></label><input className="input" id="r-alias" name="alias" autoComplete="nickname" maxLength={30} /></div>
      <div><label className="label" htmlFor="r-pass">Contraseña</label><input className="input" id="r-pass" name="password" type="password" autoComplete="new-password" minLength={8} required /><p className="mt-1 text-xs text-ink/50">Mínimo 8 caracteres, con letras y números.</p><MostrarContrasena target="r-pass" /></div>
      <div><label className="label" htmlFor="r-pass2">Repite la contraseña</label><input className="input" id="r-pass2" name="password2" type="password" autoComplete="new-password" required /></div>
      <label className="flex items-start gap-3 text-sm text-ink/80">
        <input type="checkbox" name="adult" required className="mt-0.5 h-5 w-5 flex-none accent-cyan-400" />
        <span>Tengo 18 años o más y acepto los <Link href="/legal/terminos" className="text-cyan-300 underline">términos</Link> y la <Link href="/legal/privacidad" className="text-cyan-300 underline">política de privacidad</Link>.</span>
      </label>
      <Submit>Crear cuenta</Submit>
      <button type="button" onClick={() => setWithCode(true)} className="min-h-11 w-full text-sm text-cyan-300">Prefiero recibir una contraseña temporal por correo</button>
    </form>
  );
}

/* ---------------- Registro (o entrada) con código temporal por correo ---------------- */
function EmailCode({ mode }: { mode: "registro" | "login" }) {
  const [sent, send] = useActionState<CodeState, FormData>(requestEmailCode, undefined);
  const [checked, verify] = useActionState<CodeState, FormData>(verifyEmailCode, undefined);
  const [again, setAgain] = useState(false);
  const step = !again && (checked?.step === "code" || sent?.step === "code");
  const email = checked?.email ?? sent?.email ?? "";

  if (step) return (
    <form action={verify} className="space-y-4">
      <div><h2 className="font-display text-3xl font-semibold">Revisa tu correo</h2></div>
      <Alert kind="ok">{sent?.ok ?? `Te hemos enviado una contraseña temporal a ${email}.`}</Alert>
      {checked?.error && <Alert>{checked.error}</Alert>}
      <input type="hidden" name="email" value={email} />
      <CodeInput />
      <p className="text-sm text-ink/60">También puedes pulsar el botón o enlace del correo desde este mismo móvil.</p>
      <Submit>Activar y entrar</Submit>
      <button type="button" onClick={() => setAgain(true)} className="min-h-11 w-full text-sm text-cyan-300">Usar otro correo o pedir un código nuevo</button>
    </form>
  );

  return (
    <form action={(fd) => { setAgain(false); send(fd); }} className="space-y-4">
      <div>
        <h1 className="font-display text-3xl font-semibold">{mode === "registro" ? "Crea tu cuenta" : "Entra sin contraseña"}</h1>
        <p className="mt-1 text-sm text-ink/60">{mode === "registro" ? "Solo necesitas tu correo. Te enviaremos una contraseña temporal para activar tu cuenta." : "Te enviaremos una contraseña temporal a tu correo."}</p>
      </div>
      {sent?.error && <Alert>{sent.error}</Alert>}
      <input type="hidden" name="mode" value={mode} />
      <div><label className="label" htmlFor={`e-${mode}`}>Correo electrónico</label><input className="input" id={`e-${mode}`} name="email" type="email" inputMode="email" autoComplete="email" required placeholder="tu@correo.com" defaultValue={email} /></div>
      {mode === "registro" && (<>
        <div><label className="label" htmlFor="alias">Nombre o alias <span className="font-normal text-ink/45">(opcional)</span></label><input className="input" id="alias" name="alias" autoComplete="nickname" maxLength={30} placeholder="Cómo quieres que te llamen" /></div>
      </>)}
      <Submit>{mode === "registro" ? "Crear cuenta" : "Enviar contraseña temporal"}</Submit>
      {mode === "registro" && <p className="text-center text-xs text-ink/60">Al crear tu cuenta confirmas que tienes 18 años o más y aceptas los <Link href="/legal/terminos" className="text-cyan-300 underline">términos</Link> y la <Link href="/legal/privacidad" className="text-cyan-300 underline">política de privacidad</Link>.</p>}
    </form>
  );
}

/* ---------------- Teléfono + código SMS ---------------- */
const PREFIXES = ["+34", "+52", "+57", "+54", "+56", "+51", "+58", "+593", "+1"];
function PhoneTab({ enabled }: { enabled: boolean }) {
  const [sent, send] = useActionState<CodeState, FormData>(requestPhoneCode, undefined);
  const [checked, verify] = useActionState<CodeState, FormData>(verifyPhoneCode, undefined);
  const [again, setAgain] = useState(false);
  const step = !again && (checked?.step === "code" || sent?.step === "code");
  const phone = checked?.phone ?? sent?.phone ?? "";
  const [wait, setWait] = useState(0);
  useEffect(() => { if (sent?.step === "code") setWait(30); }, [sent]);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  if (!enabled) return (
    <div className="space-y-3">
      <h1 className="font-display text-3xl font-semibold">Entra con tu teléfono</h1>
      <Alert kind="info">El acceso por SMS todavía no está activado. Mientras tanto, regístrate con tu correo.</Alert>
    </div>
  );

  if (step) return (
    <form action={verify} className="space-y-4">
      <h2 className="font-display text-3xl font-semibold">Escribe el código</h2>
      {sent?.ok && <Alert kind="ok">{sent.ok}</Alert>}
      {checked?.error && <Alert>{checked.error}</Alert>}
      <input type="hidden" name="phone" value={phone} />
      <CodeInput />
      <Submit>Verificar y entrar</Submit>
      <button type="button" disabled={wait > 0} onClick={() => setAgain(true)} className="min-h-11 w-full text-sm text-cyan-300 disabled:text-ink/40">
        {wait > 0 ? `Pedir otro código en ${wait} s` : "Cambiar número o reenviar código"}
      </button>
    </form>
  );

  return (
    <form action={(fd) => { setAgain(false); send(fd); }} className="space-y-4">
      <div><h1 className="font-display text-3xl font-semibold">Entra con tu teléfono</h1><p className="mt-1 text-sm text-ink/60">Te enviaremos un código de 6 cifras por SMS.</p></div>
      {sent?.error && <Alert>{sent.error}</Alert>}
      <label className="label" htmlFor="phone">Número de móvil</label>
      <div className="flex gap-2">
        <select name="prefix" aria-label="Prefijo del país" className="input w-28 flex-none" defaultValue="+34">{PREFIXES.map((p) => <option key={p}>{p}</option>)}</select>
        <input className="input" id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" required placeholder="612 345 678" pattern="[0-9 ]{7,15}" />
      </div>
      <Submit>Enviar código</Submit>
    </form>
  );
}

/* Seis casillas para el código; aceptan pegar el código entero y el autocompletado del SMS */
function CodeInput() {
  const [v, setV] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  // Al completar las 6 cifras (escritas o pegadas desde el mensaje) se envía solo
  function set(raw: string) {
    const d = raw.replace(/\D/g, "").slice(0, 6);
    setV(d);
    if (d.length === 6) setTimeout(() => ref.current?.form?.requestSubmit(), 50);
  }
  // Android/Chrome: lee el código del SMS automáticamente (Web OTP).
  // El SMS debe terminar en: @su-corazon.vercel.app #123456   (en iPhone basta con autoComplete="one-time-code")
  useEffect(() => {
    if (!("OTPCredential" in window)) return;
    const ac = new AbortController();
    (navigator.credentials.get as (o: unknown) => Promise<{ code?: string } | null>)({ otp: { transport: ["sms"] }, signal: ac.signal })
      .then((c) => { if (c?.code) set(c.code); }).catch(() => {});
    return () => ac.abort();
  }, []);
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input ref={ref} name="token" value={v} onChange={(e) => set(e.target.value)}
        inputMode="numeric" autoComplete="one-time-code" aria-label="Código de 6 cifras" maxLength={6}
        className="absolute inset-0 h-full w-full opacity-0" />
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`grid h-14 place-items-center rounded-xl border font-display text-2xl ${i === v.length ? "border-cyan-300 shadow-[0_0_0_3px_rgb(0_240_255/.16)]" : "border-white/15"} bg-black/40`}>{v[i] ?? ""}</div>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-ink/50">En el iPhone toca el código que aparece sobre el teclado: se rellena y entra solo.</p>
    </div>
  );
}

/* ---------------- Facebook, Apple (iCloud) y teléfono ---------------- */
type ProviderId = keyof Providers;
const SOCIAL: { id: ProviderId; name: string; label: string; look: string; icon: React.ReactNode }[] = [
  { id: "facebook", name: "Facebook", label: "Continuar con Facebook", look: "border-[#1877f2]/50 bg-[#1877f2]/15",
    icon: <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#4b9bff]" fill="currentColor" aria-hidden><path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" /></svg> },
  { id: "apple", name: "Apple", label: "Continuar con Apple (iCloud)", look: "",
    icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.2 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.5-1-2.5-3.9zM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z" /></svg> },
  { id: "phone", name: "tu teléfono", label: "Continuar con mi teléfono", look: "border-cyan-300/40 bg-cyan-300/10",
    icon: <svg viewBox="0 0 24 24" className="h-5 w-5 text-cyan-300" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></svg> },
];

function Social({ providers, onPhone, next }: { providers: Providers; onPhone: () => void; next: string }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<ProviderId | null>(null);
  // al volver atrás desde Facebook o Apple el navegador recupera la página: se quita el «Conectando…»
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setBusy(null); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function handleProviderLogin(id: ProviderId) {
    setErr("");
    if (id === "phone") return onPhone();
    setBusy(id);
    // /bienvenida y /login están reservadas en el callback para los correos de confirmación
    const dest = next === "/bienvenida" || next === "/login" ? "/inicio" : next;
    try {
      // Supabase genera y comprueba «state», «nonce» y PKCE; aquí no hay ninguna clave secreta.
      const { error } = await createClient().auth.signInWithOAuth({
        provider: id,
        options: { redirectTo: `${location.origin}/auth/callback?via=oauth&next=${encodeURIComponent(dest)}` },
      });
      if (error) throw error;
    } catch {
      setBusy(null);
      setErr(`No hemos podido conectar con ${SOCIAL.find((x) => x.id === id)!.name}. Inténtalo de nuevo.`);
    }
  }

  return (
    <div className="mt-6">
      <div className="mb-3 flex items-center gap-3 text-xs text-ink/45"><span className="h-px flex-1 bg-white/10" />o continúa con<span className="h-px flex-1 bg-white/10" /></div>
      {err && <div className="mb-3"><Alert>{err}</Alert></div>}
      <div className="grid gap-2.5">
        {SOCIAL.map(({ id, label, look, icon }) => (
          <button key={id} type="button" disabled={!providers[id] || busy !== null} aria-busy={busy === id} onClick={() => handleProviderLogin(id)}
            className={`btn btn-ghost justify-start !rounded-2xl !px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:opacity-60 ${look}`}>
            <span className="grid h-5 w-5 flex-none place-items-center">{busy === id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-cyan-300" /> : icon}</span>
            {busy === id ? "Conectando…" : label}
            {!providers[id] && <span className="ml-auto flex-none rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-ink/60">Próximamente</span>}
          </button>
        ))}
      </div>
      {Object.values(providers).some(Boolean) && <p className="mt-3 text-center text-xs text-ink/60">Al continuar confirmas que tienes 18 años o más y aceptas los <Link href="/legal/terminos" className="text-cyan-300 underline">términos</Link> y la <Link href="/legal/privacidad" className="text-cyan-300 underline">política de privacidad</Link>.</p>}
    </div>
  );
}
