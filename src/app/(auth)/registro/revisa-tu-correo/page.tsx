"use client";
import Link from "next/link";
import { useActionState, use } from "react";
import { resendConfirmation } from "../../actions";
import { Alert, Submit } from "@/components/ui/FormBits";
import { HeartLogo } from "@/components/HeartLogo";

export default function Page({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email = "" } = use(searchParams);
  const [state, action] = useActionState(resendConfirmation, undefined);
  return (
    <div className="card space-y-4 p-7 text-center">
      <div className="mx-auto w-fit"><HeartLogo size={44} animated /></div>
      <h1 className="font-display text-3xl">Revisa tu correo</h1>
      <p className="text-sm text-ink/70">Te hemos enviado un enlace de confirmación{email && <> a <b>{email}</b></>}. Ábrelo para activar tu cuenta y completar tu perfil.</p>
      {state?.ok && <Alert kind="ok">{state.ok}</Alert>}
      <form action={action} className="space-y-3">
        <input type="hidden" name="email" value={email} />
        <Submit className="btn-ghost">Reenviar correo</Submit>
      </form>
      <p className="text-xs text-ink/50">¿No lo encuentras? Mira en la carpeta de spam. <Link href="/login" className="text-rose-600">Ir a iniciar sesión</Link></p>
    </div>
  );
}
