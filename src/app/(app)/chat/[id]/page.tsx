import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { ChatRoom } from "./ChatRoom";
import type { Conversation, Message } from "@/lib/types";

export const metadata = { title: "Conversación" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(`/chat/${id}`);
  const { data: convs } = await supabase.rpc("my_conversations");
  const conv = ((convs ?? []) as Conversation[]).find((c) => c.conversation_id === id);
  if (!conv) notFound();
  const { data: msgs } = await supabase.from("messages").select("*").eq("conversation_id", id).order("created_at", { ascending: false }).limit(80);
  const urls = await signPaths(supabase, [conv.other_photo]);
  return <ChatRoom me={user.id} conv={conv} otherPhoto={conv.other_photo ? urls[conv.other_photo] : undefined} initial={((msgs ?? []) as Message[]).reverse()} />;
}
