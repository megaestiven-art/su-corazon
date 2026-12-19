import Link from "next/link";
import { HeartLogo } from "@/components/HeartLogo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_40%_at_50%_0%,#ffd6e0_0%,transparent_70%)]" />
      <Link href="/" className="relative mb-6 flex flex-col items-center gap-2" aria-label="Volver al inicio">
        <span className="glow-ring"><HeartLogo size={64} animated className="heart-glow" /></span>
        <span className="font-display text-2xl">Su <span className="text-rose-600">Corazón</span></span>
      </Link>
      <div className="relative w-full max-w-md fade-in">{children}</div>
    </div>
  );
}
