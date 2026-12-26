import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { markContactHandled } from "../actions";

export default async function Page() {
  await requireAdmin(); // el layout no basta: Next genera página y layout por separado
  const { data } = await createAdminClient().from("contact_messages").select("*").order("handled").order("created_at", { ascending: false }).limit(100);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Mensajes de contacto</h1>
      {!data?.length && <p className="card p-6 text-center text-sm text-ink/50">Sin mensajes.</p>}
      {(data ?? []).map((m) => (
        <article key={m.id} className={`card p-5 ${m.handled ? "opacity-60" : ""}`}>
          <p className="text-sm"><b>{m.subject}</b> — {m.name} &lt;{m.email}&gt; <span className="text-xs text-ink/50">· {new Date(m.created_at).toLocaleString("es-ES")}</span></p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-ink/80">{m.body}</p>
          {!m.handled && <form action={markContactHandled} className="mt-3"><input type="hidden" name="id" value={m.id} /><button className="btn btn-ghost !py-1.5 text-sm">Marcar como atendido</button></form>}
        </article>
      ))}
    </div>
  );
}
