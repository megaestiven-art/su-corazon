import Link from "next/link";
import Image from "next/image";
import { HeartLogo } from "@/components/HeartLogo";

const demo = [
  { slug: "lucia", name: "Lucía", age: 29, city: "Valencia", tags: ["Viajes", "Jazz"] },
  { slug: "marco", name: "Marco", age: 33, city: "Madrid", tags: ["Escalada", "Cocina"] },
  { slug: "sara", name: "Sara", age: 31, city: "Sevilla", tags: ["Danza", "Libros"] },
  { slug: "daniel", name: "Daniel", age: 27, city: "Bilbao", tags: ["Surf", "Cine"] },
];

const steps = [
  { t: "Crea tu perfil", d: "Cuéntanos quién eres, qué te gusta y qué buscas. Sube tus mejores fotos." },
  { t: "Descubre personas", d: "Explora perfiles cerca de ti con filtros por edad, distancia e intereses." },
  { t: "Encuentra coincidencias", d: "Cuando os gustáis mutuamente, se crea una conexión al instante." },
  { t: "Comienza a conversar", d: "Chat privado en tiempo real, solo entre personas que se han elegido." },
  { t: "Conoce a alguien especial", d: "Queda con calma y seguridad. Las mejores historias empiezan así." },
];

const testimonials = [
  { q: "Me gustó que solo pudieran escribirme personas con las que había coincidido. Se siente tranquilo.", a: "Andrea, 32" },
  { q: "Los filtros de intereses me ayudaron a encontrar a alguien que también corre maratones.", a: "Pablo, 36" },
  { q: "El diseño es precioso y muy fácil de usar. La verificación de fotos da mucha confianza.", a: "Marta, 28" },
];

function Step({ i, t, d }: { i: number; t: string; d: string }) {
  return (
    <li className="card relative p-6">
      <span className="font-display text-4xl text-cyan-300/70">{String(i).padStart(2, "0")}</span>
      <h3 className="mt-2 text-lg font-semibold">{t}</h3>
      <p className="mt-1 text-sm text-ink/60">{d}</p>
    </li>
  );
}

export default function Home() {
  return (
    <>
      {/* PORTADA: póster con IA. Los botones dibujados en la imagen son enlaces reales superpuestos. */}
      <section aria-label="Portada" className="relative px-3 pt-4 md:pt-10">
        <div className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[28px] border border-white/10 shadow-[0_0_60px_rgb(168_85_255/.25)]">
          <Image src="/brand/portada.webp" alt="Su Corazón · Encuentra tu mitad: ilustración de una pareja con un corazón neón" width={756} height={1344} priority sizes="(max-width: 460px) 94vw, 420px" className="block h-auto w-full" />
          {/* posiciones en % sobre la imagen original de 756 × 1344 */}
          <Link href="/descubrir" aria-label="Descubrir mi mitad" className="absolute rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300" style={{ left: "20%", top: "83.3%", width: "60%", height: "6%" }} />
          <Link href="/login" aria-label="Iniciar sesión" className="absolute rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300" style={{ left: "20%", top: "91.4%", width: "28.6%", height: "4.6%" }} />
          <Link href="/registro" aria-label="Crear cuenta" className="absolute rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300" style={{ left: "51.4%", top: "91.4%", width: "28.6%", height: "4.6%" }} />
        </div>
        <p className="mt-2 text-center text-[11px] text-ink/40">Ilustración creada con IA</p>
      </section>

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_80%_10%,rgb(168_85_255/.28)_0%,transparent_60%),radial-gradient(50%_50%_at_0%_100%,rgb(0_240_255/.16)_0%,transparent_60%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 md:grid-cols-[1.1fr_1fr] md:pt-20">
          <div>
            <span className="chip"><HeartLogo size={14} /> Solo para mayores de 18 años · Perfiles verificables</span>
            <h1 className="neon-title mt-6 font-display text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Las mejores historias comienzan con una conexión.
            </h1>
            <p className="mt-6 max-w-lg text-lg text-ink/70">Conoce personas, descubre nuevas conexiones y encuentra a alguien especial.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/descubrir" className="btn btn-primary text-sm tracking-wide">ENCONTRAR MI CONEXIÓN</Link>
              <Link href="/registro" className="btn btn-ghost text-sm tracking-wide">CREAR MI PERFIL</Link>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-ink/60">
              <li>✓ Chat solo entre coincidencias</li>
              <li>✓ Ubicación siempre aproximada</li>
              <li>✓ Denuncia y bloqueo en un toque</li>
            </ul>
          </div>

          <div className="relative mx-auto h-[420px] w-full max-w-md">
            <div className="glow-ring absolute left-1/2 top-[52%] z-10 w-fit -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/60 p-3 shadow-xl ring-1 ring-cyan-300/40"><HeartLogo size={64} animated className="heart-glow" /></div>
            {demo.slice(0, 2).map((p, i) => (
              <figure
                key={p.slug}
                className="card absolute w-52 overflow-hidden pop-in"
                style={{
                  left: ["2%", "50%"][i], top: ["14%", "2%"][i],
                  rotate: ["-7deg", "6deg"][i], animationDelay: `${i * 120}ms`, zIndex: 1,
                }}
              >
                <div className="relative aspect-[4/5]">
                  <Image src={`/demo/${p.slug}.svg`} alt={`Ilustración de perfil de demostración: ${p.name}`} fill className="object-cover" unoptimized />
                  <span className="demo-badge absolute left-3 top-3">Demo</span>
                </div>
                <figcaption className="flex items-center justify-between p-3">
                  <span><b>{p.name}</b>, {p.age}<br /><span className="text-xs text-ink/50">{p.city}</span></span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50"><HeartLogo size={18} /></span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* CÓMO FUNCIONA */}
      <section id="como-funciona" className="mx-auto max-w-6xl px-4 py-16">
        <div className="text-center">
          <h2 className="font-display text-4xl">Cómo funciona</h2>
          <p className="mt-3 text-ink/60">Cinco pasos, sin complicaciones.</p>
        </div>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((s, i) => <Step key={s.t} i={i + 1} {...s} />)}
        </ol>
      </section>

      {/* PERFILES DEMO */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-4xl">Personas que podrías conocer</h2>
            <p className="mt-2 text-sm text-ink/60">Perfiles <b>de demostración</b> con ilustraciones: no son usuarios reales.</p>
          </div>
          <Link href="/registro" className="btn btn-dark text-sm">Ver perfiles reales</Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {demo.map((p) => (
            <article key={p.slug} className="card group overflow-hidden">
              <div className="relative aspect-[4/5] overflow-hidden">
                <Image src={`/demo/${p.slug}.svg`} alt={`Perfil de demostración: ${p.name}`} fill unoptimized className="object-cover transition duration-500 group-hover:scale-105" />
                <span className="demo-badge absolute left-3 top-3">Demo</span>
              </div>
              <div className="p-4">
                <h3 className="font-semibold">{p.name}, {p.age}</h3>
                <p className="text-xs text-ink/50">{p.city} · a menos de 10 km</p>
                <div className="mt-3 flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="chip">{t}</span>)}</div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SEGURIDAD */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="card grid gap-8 overflow-hidden bg-ink p-8 text-white md:grid-cols-2 md:p-12">
          <div>
            <h2 className="font-display text-4xl">Tu tranquilidad, primero.</h2>
            <p className="mt-4 text-white/70">Diseñamos cada función pensando en la seguridad: nadie puede escribirte sin una coincidencia mutua, tu ubicación nunca es exacta y puedes bloquear o denunciar en cualquier momento.</p>
            <Link href="/seguridad" className="btn mt-6 bg-white text-ink">Cómo te protegemos</Link>
          </div>
          <ul className="grid gap-3 text-sm sm:grid-cols-2">
            {["Verificación de correo", "Verificación de fotos con selfie", "Verificación de teléfono", "Moderación de fotos", "Denuncias revisadas por personas", "Límites anti-spam"].map((x) => (
              <li key={x} className="flex items-center gap-3 rounded-2xl bg-white/5 p-4"><HeartLogo size={18} variant="white" />{x}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* TESTIMONIOS */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center font-display text-4xl">Lo que nos cuentan</h2>
        <p className="mt-2 text-center text-sm text-ink/50">Testimonios <b>ficticios</b> de demostración, hasta que lleguen los primeros reales.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {testimonials.map((t) => (
            <figure key={t.a} className="card p-6">
              <span className="demo-badge">Ficticio</span>
              <blockquote className="mt-4 font-display text-lg leading-relaxed">“{t.q}”</blockquote>
              <figcaption className="mt-4 text-sm text-ink/50">— {t.a}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="glow-ring mx-auto w-fit"><HeartLogo size={72} animated className="heart-glow" /></div>
        <h2 className="mt-8 font-display text-4xl sm:text-5xl">¿Lista o listo para conocer su corazón?</h2>
        <p className="mt-4 text-ink/60">Crear tu perfil es gratis y lleva menos de tres minutos.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/registro" className="btn btn-primary">CREAR MI PERFIL</Link>
          <Link href="/precios" className="btn btn-ghost">Ver planes</Link>
        </div>
      </section>
    </>
  );
}
