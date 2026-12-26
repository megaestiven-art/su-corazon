import Link from "next/link";
import { HeartLogo } from "@/components/HeartLogo";

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <section className="card mx-auto max-w-lg p-8 text-center">
      <div className="mx-auto w-fit"><HeartLogo size={56} animated /></div>
      <p className="mt-4 text-sm font-semibold text-rose-600">Próximamente</p>
      <h1 className="mt-1 font-display text-3xl">{title}</h1>
      <p className="mt-3 text-sm text-ink/70">{text}</p>
      <Link href="/descubrir" className="btn btn-primary mt-6">Descubrir personas</Link>
    </section>
  );
}
