import sharp from "sharp";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Vista previa difuminada de un perfil bloqueado. La imagen se reduce y difumina en el servidor:
// el navegador nunca recibe la foto original ni su URL hasta que el perfil se desbloquea.
export async function GET(_: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;
  if (!/^[0-9a-f-]{36}$/.test(slot)) return new NextResponse(null, { status: 400 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new NextResponse(null, { status: 401 });
  const admin = createAdminClient();
  const { data: s } = await admin.from("mystery_slots").select("user_id, target_id").eq("id", slot).maybeSingle();
  if (!s || s.user_id !== auth.user.id) return new NextResponse(null, { status: 404 });
  const { data: p } = await admin.from("profiles").select("main_photo_path, is_suspended").eq("id", s.target_id).maybeSingle();
  if (!p?.main_photo_path || p.is_suspended) return new NextResponse(null, { status: 404 });
  const { data: file } = await admin.storage.from("profile-photos").download(p.main_photo_path);
  if (!file) return new NextResponse(null, { status: 404 });
  const out = await sharp(Buffer.from(await file.arrayBuffer())).resize(24, 30, { fit: "cover" }).blur(2).resize(240, 300).blur(12).jpeg({ quality: 60 }).toBuffer();
  return new NextResponse(new Uint8Array(out), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
