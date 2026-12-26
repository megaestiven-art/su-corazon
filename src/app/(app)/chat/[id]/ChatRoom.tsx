"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccount } from "@/components/app/AccountProvider";
import { Avatar } from "@/components/app/Avatar";
import { DateDialog } from "@/components/app/DateDialog";
import { ReportDialog } from "@/components/app/ReportDialog";
import { HeartLogo } from "@/components/HeartLogo";
import { IconBack, IconCheck, IconImage, IconMore, IconSend } from "@/components/app/Icons";
import { compressToBlob, randomName } from "@/lib/images";
import { isOnline, TZ } from "@/lib/photos";
import type { Conversation, Message } from "@/lib/types";

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });

export function ChatRoom({ me, conv, invisible, otherPhoto, initial }: { me: string; conv: Conversation; invisible: boolean; otherPhoto?: string; initial: Message[] }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const { refresh, toast } = useAccount();
  const [msgs, setMsgs] = useState<Message[]>(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [imgUrls, setImgUrls] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [online, setOnline] = useState(isOnline(conv.other_last_active));
  const [typing, setTyping] = useState(false);
  const [live, setLive] = useState(false);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const [dating, setDating] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const chRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markRead = useCallback(async () => { await supabase.rpc("mark_conversation_read", { conv: conv.conversation_id }); refresh(); }, [supabase, conv.conversation_id, refresh]);

  const merge = useCallback((incoming: Message[]) => {
    setMsgs((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) map.set(m.id, { ...map.get(m.id), ...m });
      return [...map.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
    });
  }, []);

  // firma URLs de imágenes del chat (bucket privado, solo miembros de la conversación)
  useEffect(() => {
    const missing = msgs.filter((m) => m.image_path && !imgUrls[m.image_path]).map((m) => m.image_path!) ;
    if (!missing.length) return;
    supabase.storage.from("chat-images").createSignedUrls(missing, 3600).then(({ data }) => {
      setImgUrls((u) => ({ ...u, ...Object.fromEntries((data ?? []).map((x) => [x.path, x.signedUrl])) }));
    });
  }, [msgs, imgUrls, supabase]);

  useEffect(() => {
    markRead();
    const ch = supabase.channel(`chat:${conv.conversation_id}`, { config: { presence: { key: me } } });
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conv.conversation_id}` }, (p) => {
      const m = p.new as Message; merge([m]); if (m.sender_id !== me) markRead();
    })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conv.conversation_id}` }, (p) => merge([p.new as Message]))
      .on("presence", { event: "sync" }, () => setOnline(Object.keys(ch.presenceState()).some((k) => k !== me) || isOnline(conv.other_last_active)))
      .on("broadcast", { event: "typing" }, (p) => {
        if (p.payload?.from === me) return;
        setTyping(true); if (typingTimer.current) clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), 3000);
      })
      .subscribe((status) => { setLive(status === "SUBSCRIBED"); if (status === "SUBSCRIBED" && !invisible) ch.track({ at: Date.now() }); });
    chRef.current = ch;
    return () => { supabase.removeChannel(ch); };
  }, [supabase, conv.conversation_id, conv.other_last_active, me, invisible, merge, markRead]);

  // Respaldo: si el canal en tiempo real no está disponible, consulta la base de datos cada 4 s.
  useEffect(() => {
    if (live) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      const { data } = await supabase.from("messages").select("*").eq("conversation_id", conv.conversation_id).order("created_at", { ascending: false }).limit(50);
      const list = (data ?? []) as Message[];
      merge(list);
      if (list.some((m) => m.sender_id !== me && !m.read_at)) markRead();
    }, 4000);
    return () => clearInterval(t);
  }, [live, supabase, conv.conversation_id, me, merge, markRead]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length, typing]);

  async function send(body?: string, image_path?: string) {
    const clean = body?.trim();
    if (!clean && !image_path) return;
    setSending(true);
    const { data, error } = await supabase.from("messages").insert({ conversation_id: conv.conversation_id, sender_id: me, body: clean || null, image_path: image_path ?? null }).select().single();
    setSending(false);
    if (error) { toast(error.message.includes("Demasiadas") ? "Vas muy rápido. Espera un momento." : error.message, "error"); return false; }
    merge([data as Message]);
    return true;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const t = text; setText("");
    if (!(await send(t))) setText(t);
  }

  async function onImage(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Solo se pueden enviar imágenes", "error");
    if (!confirm("¿Enviar esta foto? Recuerda no compartir imágenes íntimas ni datos personales.")) return;
    setSending(true);
    try {
      const blob = await compressToBlob(file, 1400, 0.82); // elimina EXIF / ubicación
      const path = `${conv.conversation_id}/${randomName()}`;
      const up = await supabase.storage.from("chat-images").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      await send(undefined, path);
    } catch { toast("No se pudo enviar la imagen", "error"); } finally { setSending(false); }
  }

  function onType(v: string) {
    setText(v);
    if (!invisible) chRef.current?.send({ type: "broadcast", event: "typing", payload: { from: me } });
  }

  async function block() {
    if (!confirm(`¿Bloquear a ${conv.other_name}? No podréis veros ni escribiros.`)) return;
    const { error } = await supabase.rpc("block_user", { target: conv.other_id });
    if (error) return toast(error.message, "error");
    toast(`${conv.other_name} ha sido bloqueado`); router.replace("/chat"); router.refresh();
  }
  async function unmatch() {
    if (!confirm(`¿Deshacer la conexión con ${conv.other_name}?`)) return;
    await supabase.rpc("unmatch", { match: conv.match_id });
    router.replace("/chat"); router.refresh();
  }

  let lastDay = "";
  return (
    <div className="mx-auto flex h-[calc(100dvh-9.5rem)] max-w-2xl flex-col md:h-[calc(100dvh-7rem)]">
      <header className="card flex items-center gap-3 rounded-b-none px-3 py-2.5">
        <Link href="/chat" aria-label="Volver" className="rounded-full p-2 hover:bg-rose-50"><IconBack /></Link>
        <Link href={`/u/${conv.other_id}`} className="flex flex-1 items-center gap-3">
          <Avatar src={otherPhoto} name={conv.other_name} size={42} />
          <div><p className="font-semibold leading-tight">{conv.other_name}</p><p className="text-xs text-ink/50">{typing ? "escribiendo…" : online ? <span className="text-emerald-600">En línea</span> : "Desconectado"}</p></div>
        </Link>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)} aria-label="Opciones" className="rounded-full p-2 hover:bg-rose-50"><IconMore /></button>
          {menu && (
            <div className="card absolute right-0 z-20 mt-1 w-52 p-1.5 text-sm fade-in" onMouseLeave={() => setMenu(false)}>
              <Link href={`/u/${conv.other_id}`} className="block rounded-xl px-3 py-2 hover:bg-rose-50">Ver perfil</Link>
              <button onClick={() => { setMenu(false); setDating(true); }} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-rose-50">Proponer una cita</button>
              <button onClick={unmatch} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-rose-50">Deshacer conexión</button>
              <button onClick={block} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-rose-50">Bloquear</button>
              <button onClick={() => { setMenu(false); setReport(true); }} className="block w-full rounded-xl px-3 py-2 text-left text-rose-600 hover:bg-rose-50">Denunciar</button>
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 space-y-1.5 overflow-y-auto bg-white/60 px-3 py-4" data-testid="messages">
        {!msgs.length && (
          <div className="flex flex-col items-center py-10 text-center text-sm text-ink/60">
            <HeartLogo size={44} animated /><p className="mt-3">Tenéis una conexión. ¡Rompe el hielo!</p>
            <p className="mt-1 max-w-xs text-xs text-ink/40">Consejo: pregunta por algo de su perfil. Nunca compartas datos bancarios ni tu dirección.</p>
          </div>
        )}
        {msgs.map((m) => {
          const mine = m.sender_id === me;
          const day = fmtDay(m.created_at);
          const showDay = day !== lastDay; lastDay = day;
          return (
            <div key={m.id}>
              {showDay && <p className="py-2 text-center text-[11px] uppercase tracking-wide text-ink/40">{day}</p>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[78%] rounded-3xl px-4 py-2 text-[15px] shadow-sm ${mine ? "rounded-br-lg bg-gradient-to-br from-rose-500 to-rose-600 text-white" : "rounded-bl-lg bg-white text-ink"}`}>
                  {m.image_path && (
                    <button type="button" className="relative mb-1 block overflow-hidden rounded-2xl" onClick={() => setRevealed((r) => ({ ...r, [m.id]: true }))}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {imgUrls[m.image_path] ? <img src={imgUrls[m.image_path]} alt="Imagen enviada" className={`max-h-72 w-full object-cover transition ${!mine && !revealed[m.id] ? "scale-110 blur-xl" : ""}`} /> : <span className="block h-40 w-48 animate-pulse bg-rose-100" />}
                      {!mine && !revealed[m.id] && <span className="absolute inset-0 flex items-center justify-center bg-ink/30 text-xs font-semibold text-white">Toca para ver la imagen</span>}
                    </button>
                  )}
                  {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                  <p className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/75" : "text-ink/40"}`}>
                    {fmtTime(m.created_at)}
                    {mine && <span title={m.read_at ? "Leído" : "Enviado"} className="flex">{m.read_at ? <><IconCheck size={12} /><IconCheck size={12} className="-ml-2" /></> : <IconCheck size={12} />}</span>}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        {typing && <p className="pl-2 text-xs text-ink/50">{conv.other_name} está escribiendo…</p>}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="card flex items-end gap-2 rounded-t-none p-2.5">
        <label className="cursor-pointer rounded-full p-2.5 text-ink/50 hover:bg-rose-50 hover:text-rose-600" aria-label="Enviar foto">
          <IconImage /><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { onImage(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <textarea
          value={text} onChange={(e) => onType(e.target.value)} rows={1} maxLength={2000} placeholder="Escribe un mensaje…" aria-label="Mensaje"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }}
          className="input max-h-32 min-h-[44px] flex-1 resize-none !rounded-3xl !py-2.5"
        />
        <button type="submit" disabled={sending || !text.trim()} aria-label="Enviar" className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-rose-400 to-rose-600 text-white disabled:opacity-40"><IconSend size={20} /></button>
      </form>

      {dating && <DateDialog targets={[{ conversationId: conv.conversation_id, name: conv.other_name }]} onClose={() => setDating(false)} onDone={() => { setDating(false); toast(`Propuesta enviada a ${conv.other_name}`); }} />}
      {report && <ReportDialog target={conv.other_id} name={conv.other_name} conversation={conv.conversation_id} onClose={() => setReport(false)} onDone={(b) => { setReport(false); toast("Denuncia enviada. Gracias por ayudarnos."); if (b) { router.replace("/chat"); router.refresh(); } }} />}
    </div>
  );
}
