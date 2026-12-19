import Link from "next/link";
import { plans, formatPrice, type PlanId } from "@/config/site";
import type { Prices } from "@/lib/settings";
import { CheckoutButton } from "./app/CheckoutButton";

export function PricingCards({ prices, likes, current, loggedIn }: { prices: Prices; likes: { free: number; premium: number; vip: number }; current?: PlanId; loggedIn: boolean }) {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {(Object.keys(plans) as PlanId[]).map((id) => {
        const p = plans[id];
        const price = id === "free" ? 0 : prices[id].amount;
        const isCurrent = current === id;
        return (
          <article key={id} className={`card relative flex flex-col p-7 ${p.highlight ? "ring-2 ring-rose-400 md:-translate-y-3" : ""} ${id === "vip" ? "bg-ink text-white" : ""}`}>
            {p.highlight && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-rose-400 to-rose-600 px-4 py-1 text-xs font-bold text-white">MÁS ELEGIDO</span>}
            <h3 className="font-display text-2xl">{p.name}</h3>
            <p className="mt-3"><span className="text-4xl font-bold">{price ? formatPrice(price, id === "free" ? "eur" : prices[id].currency) : "0 €"}</span>{price > 0 && <span className={id === "vip" ? "text-white/60" : "text-ink/50"}> /mes</span>}</p>
            <p className={`mt-1 text-xs ${id === "vip" ? "text-white/60" : "text-ink/50"}`}>{likes[id]} Me gusta cada 24 h</p>
            <ul className={`mt-6 flex-1 space-y-2.5 text-sm ${id === "vip" ? "text-white/85" : "text-ink/75"}`}>{p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-rose-400">✓</span>{f}</li>)}</ul>
            <div className="mt-7">
              {isCurrent ? <span className="btn w-full border border-current opacity-70">Tu plan actual</span>
                : id === "free" ? (loggedIn ? <span className="btn w-full opacity-0" aria-hidden /> : <Link href="/registro" className="btn btn-ghost w-full">Empezar gratis</Link>)
                : loggedIn ? <CheckoutButton plan={id} className={id === "vip" ? "bg-white text-ink" : "btn-primary"} />
                : <Link href={`/registro`} className={`btn w-full ${id === "vip" ? "bg-white text-ink" : "btn-primary"}`}>Elegir {p.name}</Link>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
