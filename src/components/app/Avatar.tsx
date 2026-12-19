/* eslint-disable @next/next/no-img-element */
import { isOnline } from "@/lib/photos";

export function Avatar({ src, name, size = 48, lastActive }: { src?: string; name: string; size?: number; lastActive?: string | null }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {src ? <img src={src} alt={name} className="h-full w-full rounded-full object-cover" /> : <span className="flex h-full w-full items-center justify-center rounded-full bg-rose-100 font-semibold text-rose-600">{name[0]}</span>}
      {lastActive !== undefined && isOnline(lastActive) && <span title="En línea" className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500" />}
    </span>
  );
}
