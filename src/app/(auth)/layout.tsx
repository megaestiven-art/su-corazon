import Link from "next/link";
import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[45vh] [background:linear-gradient(transparent,#07070f_92%),repeating-linear-gradient(90deg,rgb(0_240_255/.08)_0_1px,transparent_1px_64px),repeating-linear-gradient(0deg,rgb(168_85_255/.08)_0_1px,transparent_1px_64px)] [transform:perspective(500px)_rotateX(58deg)] [transform-origin:bottom]" />
      <Link href="/" className="relative mb-6 flex flex-col items-center gap-2" aria-label="Volver al inicio">
        <Image src="/brand/corazon.webp" alt="" width={84} height={84} priority className="brand-heart" />
        <span className="font-display text-2xl font-semibold">Su <span className="text-cyan">Corazón</span></span>
      </Link>
      <div className="relative w-full max-w-md fade-in">{children}</div>
    </div>
  );
}
