// Genera retratos ilustrados (SVG) para los perfiles de DEMOSTRACIÓN.
// No son fotos de personas reales: así los datos de demo no se confunden con usuarios.
import { writeFileSync, mkdirSync } from "node:fs";
export const demoPeople = [
  { slug: "lucia", name: "Lucía", skin: "#f1c7a8", hair: "#3b2219", bg: ["#ffd6e0", "#ff8fab"], style: "long", top: "#b3123f" },
  { slug: "marco", name: "Marco", skin: "#d9a07b", hair: "#1f1611", bg: ["#ffe9d6", "#f7a072"], style: "short", top: "#1c1418" },
  { slug: "sara", name: "Sara", skin: "#8d5a3b", hair: "#120c0a", bg: ["#fde2f3", "#c77dff"], style: "curly", top: "#e8335c" },
  { slug: "daniel", name: "Daniel", skin: "#f3d2b8", hair: "#8a5a2b", bg: ["#e0f0ff", "#7fb3ff"], style: "short", top: "#2d4a7a" },
  { slug: "elena", name: "Elena", skin: "#e8b896", hair: "#a0522d", bg: ["#fff0e0", "#ffb38a"], style: "bob", top: "#6b2c3e" },
  { slug: "javier", name: "Javier", skin: "#c68863", hair: "#2a1d15", bg: ["#e6f7ef", "#5cc79a"], style: "beard", top: "#3a3a3a" },
  { slug: "noa", name: "Noa", skin: "#f5d6c0", hair: "#d9a441", bg: ["#fff7d6", "#ffd166"], style: "long", top: "#cf2350" },
  { slug: "adrian", name: "Adrián", skin: "#a86e4c", hair: "#0f0b09", bg: ["#ffe1e8", "#e8335c"], style: "curlyShort", top: "#fff7f2" },
  { slug: "irene", name: "Irene", skin: "#efc3a4", hair: "#5a3420", bg: ["#ece4ff", "#9d8cff"], style: "bun", top: "#1c1418" },
  { slug: "hugo", name: "Hugo", skin: "#e2b08c", hair: "#6b4a2f", bg: ["#fff1f4", "#ff8fab"], style: "beard", top: "#b3123f" },
];
function hair(p) {
  const h = p.hair;
  switch (p.style) {
    case "long": return `<path d="M118 150c0-58 34-88 82-88s82 30 82 88v150h-40V170h-84v130h-40z" fill="${h}"/>`;
    case "bob": return `<path d="M120 160c0-60 34-92 80-92s80 32 80 92v70h-30v-70h-100v70h-30z" fill="${h}"/>`;
    case "curly": return `<g fill="${h}">${Array.from({ length: 14 }, (_, i) => { const a = (Math.PI * (i + 0.5)) / 14; return `<circle cx="${200 - Math.cos(a) * 82}" cy="${150 - Math.sin(a) * 78}" r="30"/>`; }).join("")}<circle cx="120" cy="200" r="26"/><circle cx="280" cy="200" r="26"/></g>`;
    case "bun": return `<g fill="${h}"><circle cx="200" cy="58" r="30"/><path d="M128 160c0-54 30-84 72-84s72 30 72 84c-20-30-44-40-72-40s-52 10-72 40z"/></g>`;
    case "curlyShort": return `<g fill="${h}">${Array.from({ length: 11 }, (_, i) => { const a = (Math.PI * (i + 0.5)) / 11; return `<circle cx="${200 - Math.cos(a) * 66}" cy="${142 - Math.sin(a) * 62}" r="20"/>`; }).join("")}</g>`;
    case "beard": return `<g fill="${h}"><path d="M134 150c0-50 28-78 66-78s66 28 66 78c-14-22-36-30-66-30s-52 8-66 30z"/><path d="M142 190c6 52 28 76 58 76s52-24 58-76c-10 18-30 26-58 26s-48-8-58-26z" opacity=".95"/></g>`;
    default: return `<path d="M134 152c0-52 28-80 66-80s66 28 66 80c-14-24-36-32-66-32s-52 8-66 32z" fill="${h}"/>`;
  }
}
export function portrait(p) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg[0]}"/><stop offset="1" stop-color="${p.bg[1]}"/></linearGradient><radialGradient id="l" cx=".3" cy=".2" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="400" height="500" fill="url(#bg)"/><rect width="400" height="500" fill="url(#l)"/>${p.style === "long" ? hair(p) : ""}<path d="M70 500c6-96 60-150 130-150s124 54 130 150z" fill="${p.top}"/><rect x="176" y="250" width="48" height="70" rx="20" fill="${p.skin}"/><ellipse cx="200" cy="190" rx="66" ry="80" fill="${p.skin}"/>${p.style === "long" ? `<path d="M134 168c4-48 30-74 66-74s62 26 66 74c-18-26-40-36-66-36s-48 10-66 36z" fill="${p.hair}"/>` : hair(p)}<g fill="#1c1418" opacity=".75"><ellipse cx="176" cy="196" rx="6" ry="7"/><ellipse cx="224" cy="196" rx="6" ry="7"/></g><path d="M184 236q16 12 32 0" stroke="#7a2a35" stroke-width="5" fill="none" stroke-linecap="round"/><g fill="#ff8fab" opacity=".35"><circle cx="160" cy="222" r="12"/><circle cx="240" cy="222" r="12"/></g></svg>`;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync("public/demo", { recursive: true });
  for (const p of demoPeople) writeFileSync(`public/demo/${p.slug}.svg`, portrait(p));
  console.log("ok", demoPeople.length);
}
