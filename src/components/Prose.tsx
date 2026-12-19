export function PageHero({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-4 pt-14 text-center">
      <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
      {intro && <p className="mt-4 text-ink/60">{intro}</p>}
    </div>
  );
}

export function LegalDraft({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-ink/50">Última actualización: {updated}</p>
      <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <b>Borrador pendiente de revisión profesional.</b> Este texto es una plantilla orientativa y no garantiza el cumplimiento de ninguna normativa. Debe revisarlo un profesional del derecho y completarse con los datos reales del titular antes de publicar la plataforma.
      </p>
      <div className="prose-legal mt-6">{children}</div>
    </article>
  );
}
