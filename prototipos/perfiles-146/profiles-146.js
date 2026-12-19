/* =============================================================================
 * profiles-146.js — Catálogo de 146 perfiles DESTACADOS DE DEMOSTRACIÓN
 * -----------------------------------------------------------------------------
 * · Se generan con una semilla fija: siempre salen los mismos 146 perfiles.
 * · Son perfiles FICTICIOS y van marcados con `isDemo: true`. En la web real
 *   NO deben mostrarse como personas reales: la plataforma solo enseña perfiles
 *   de demostración con la etiqueta «Perfil de demostración».
 *
 * FOTOS (misma identidad en 4 contextos)
 * · Cada perfil tiene 4 fotos: retrato, tres cuartos, formal y en casa.
 * · Si `src` es null se dibuja una ilustración SVG con la MISMA identidad
 *   (mismo tono de piel, pelo, ojos y rasgos) en los 4 contextos.
 * · Para usar fotos reales: pon PHOTO_BASE (p. ej. "/fotos/") y guarda los
 *   archivos como  <PHOTO_BASE><id>/retrato.jpg, tres-cuartos.jpg, formal.jpg, casa.jpg
 *   Las 4 fotos de un perfil deben ser de LA MISMA persona, con su consentimiento
 *   por escrito (o un modelo con licencia), y nunca de personas reales sin permiso.
 *   Si una foto no carga, se vuelve a la ilustración automáticamente.
 *
 * CONECTAR BACKEND: en la web real los perfiles vienen de Supabase con la
 * función discover_profiles(); este archivo solo sirve para el prototipo.
 * ========================================================================== */
(function (global) {
  "use strict";

  const PHOTO_BASE = null; // ej. "/fotos/"  → null = usar ilustraciones
  const TOTAL = 146;

  // Generador pseudoaleatorio con semilla (mulberry32): resultados reproducibles
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const NAMES_F = ["Lucía","Sofía","Martina","Valeria","Elena","Paula","Daniela","Carla","Noa","Irene","Alba","Julia","Sara","Claudia","Lola","Aitana","Vera","Nerea","Mía","Olivia","Camila","Ariadna","Ainhoa","Marta","Laura","Andrea","Gabriela","Renata","Jimena","Abril"];
  const NAMES_M = ["Hugo","Mateo","Martín","Lucas","Leo","Daniel","Pablo","Álvaro","Adrián","Manuel","Diego","Javier","Marco","Bruno","Iker","Thiago","Nico","Gael","Samuel","Rubén","Sergio","Andrés","Gabriel","Emilio","Joel","Izan","Rodrigo","Óscar","Ángel","Víctor"];
  const NAMES_X = ["Alex","Sam","Noel","Ariel","Dani","Cris","Andy","Robin"];
  const CITIES = [
    ["Madrid", 40.42, -3.70], ["Barcelona", 41.39, 2.17], ["Valencia", 39.47, -0.38], ["Sevilla", 37.39, -5.98],
    ["Málaga", 36.72, -4.42], ["Bilbao", 43.26, -2.93], ["Zaragoza", 41.65, -0.88], ["Alicante", 38.35, -0.48],
    ["Granada", 37.18, -3.60], ["Murcia", 37.99, -1.13], ["Palma", 39.57, 2.65], ["Valladolid", 41.65, -4.72],
  ];
  const MODES = ["hoy", "lejanas", "amigos"];
  const MODE_LABEL = { hoy: "Citas para hoy", lejanas: "Citas lejanas", amigos: "Solo amigos" };
  const SIGNS = ["Aries","Tauro","Géminis","Cáncer","Leo","Virgo","Libra","Escorpio","Sagitario","Capricornio","Acuario","Piscis"];
  const KIDS = ["No tengo hijos", "Tengo hijos", "No tengo, pero quiero", "No quiero hijos", "Quizás en el futuro"];
  const LIKES = ["el café de especialidad","las rutas de montaña","el cine de autor","cocinar pasta casera","los conciertos pequeños","la fotografía analógica","el pádel","los museos","bailar salsa","los libros de misterio","viajar en tren","el surf","los juegos de mesa","el yoga al amanecer","la música indie","los mercados de barrio"];
  const PLANS = ["un paseo al atardecer","una cena improvisada","un mirador con buenas vistas","un concierto acústico","una escapada de fin de semana","un brunch largo","una exposición y unas tapas"];
  const TRAITS = ["curiosa","tranquila","divertida","detallista","aventurera","sincera","creativa","optimista"];
  const SKIN = ["#f3d2b8","#e9b996","#d39a6e","#b8784c","#8d5a37","#5e3b26"];
  const HAIR = ["#1d1412","#3b2417","#6a4024","#a1683a","#d4a86a","#2a2a35","#8e2b2b"];
  const EYES = ["#3b2a20","#4a6b3a","#2f5d86","#6b4b2a"];
  const ACCENT = [["#00f0ff","#a855ff"],["#ff4d8d","#a855ff"],["#00f0ff","#2dd4bf"],["#f59e0b","#ff4d8d"],["#8b5cf6","#22d3ee"],["#e3001b","#ff8fab"]];

  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }

  function bioFor(r, name, gender, city) {
    const t = pick(r, TRAITS).replace(/a$/, gender === "m" ? "o" : "a");
    const a = pick(r, LIKES), b = pick(r, LIKES), plan = pick(r, PLANS);
    const s = `Soy ${name}, ${t} y vivo en ${city}. Me encantan ${a} y ${b}. ` +
      `Busco a alguien con quien compartir ${plan} y conversaciones que se alarguen sin darnos cuenta. ` +
      `Si te gusta reír y descubrir sitios nuevos, creo que nos vamos a llevar bien.`;
    return s.slice(0, 500); // tope estricto de 500 caracteres
  }

  /** Identidad visual fija de una persona (se reutiliza en las 4 fotos). */
  function identity(r, gender) {
    return {
      skin: pick(r, SKIN), hair: pick(r, HAIR), eyes: pick(r, EYES), accent: pick(r, ACCENT),
      hairStyle: gender === "f" ? pick(r, ["long", "bob", "curly", "bun"]) : gender === "m" ? pick(r, ["short", "curly", "buzz", "quiff"]) : pick(r, ["bob", "short", "curly"]),
      beard: gender === "m" && r() < 0.45, glasses: r() < 0.22, freckles: r() < 0.25,
      face: 0.9 + r() * 0.18, // anchura de la cara
    };
  }

  const PHOTO_KINDS = [
    { key: "retrato", label: "Retrato" },
    { key: "tres-cuartos", label: "Tres cuartos" },
    { key: "formal", label: "Formal" },
    { key: "casa", label: "En casa" },
  ];

  function makeProfile(i, r, overrides) {
    const g = r() < 0.47 ? "f" : r() < 0.94 ? "m" : "x";
    const name = g === "f" ? pick(r, NAMES_F) : g === "m" ? pick(r, NAMES_M) : pick(r, NAMES_X);
    const [city, lat, lon] = pick(r, CITIES);
    const mode = pick(r, MODES);
    const id = "p" + String(i + 1).padStart(3, "0");
    const p = {
      id, name, gender: g, age: 19 + Math.floor(r() * 30), city, lat, lon,
      // distancia aproximada de demostración (en la web real: centro de la ciudad, nunca la ubicación exacta)
      distanceKm: mode === "lejanas" ? 60 + Math.floor(r() * 540) : 1 + Math.floor(r() * 35),
      mode, modeLabel: MODE_LABEL[mode], online: r() < 0.34,
      bio: bioFor(r, name, g, city), sign: pick(r, SIGNS), kids: pick(r, KIDS),
      waitingHalf: true, // «Esperando tu mitad de corazón»
      // compatibilidad simulada 0–100 (en la web real: un «me gusta» mutuo)
      affinity: Math.floor(r() * 101),
      look: identity(r, g), isDemo: true, createdAt: 0,
    };
    p.photos = PHOTO_KINDS.map((k) => ({ kind: k.key, label: k.label, src: PHOTO_BASE ? `${PHOTO_BASE}${id}/${k.key}.jpg` : null }));
    return Object.assign(p, overrides || {});
  }

  function generate(total = TOTAL, seed = 146) {
    const r = rng(seed);
    return Array.from({ length: total }, (_, i) => makeProfile(i, r));
  }

  /* ---------- Ilustración SVG con la misma identidad en 4 contextos ---------- */
  function hairPath(style, cx, cy, w) {
    const L = cx - w, R = cx + w;
    switch (style) {
      case "long": return `M${L - 6} ${cy + 70} Q${L - 12} ${cy - 40} ${cx} ${cy - 46} Q${R + 12} ${cy - 40} ${R + 6} ${cy + 70} L${R - 4} ${cy + 70} Q${R} ${cy - 10} ${cx} ${cy - 22} Q${L} ${cy - 10} ${L + 4} ${cy + 70}Z`;
      case "bob": return `M${L - 8} ${cy + 22} Q${L - 10} ${cy - 44} ${cx} ${cy - 46} Q${R + 10} ${cy - 44} ${R + 8} ${cy + 22} L${R} ${cy + 22} Q${R} ${cy - 14} ${cx} ${cy - 22} Q${L} ${cy - 14} ${L} ${cy + 22}Z`;
      case "curly": return `M${L - 6} ${cy + 4} ${[...Array(9)].map((_, k) => { const a = Math.PI * (1 + k / 8); return `A9 9 0 0 1 ${cx + Math.cos(a) * (w + 4)} ${cy - 8 + Math.sin(a) * (w + 8)}`; }).join(" ")} L${R + 6} ${cy + 4}Z`;
      case "bun": return `M${L - 2} ${cy + 2} Q${L - 4} ${cy - 42} ${cx} ${cy - 44} Q${R + 4} ${cy - 42} ${R + 2} ${cy + 2} Q${cx} ${cy - 26} ${L - 2} ${cy + 2}Z M${cx - 14} ${cy - 50} a14 12 0 1 0 28 0 a14 12 0 1 0 -28 0`;
      case "buzz": return `M${L} ${cy - 6} Q${L} ${cy - 40} ${cx} ${cy - 40} Q${R} ${cy - 40} ${R} ${cy - 6} Q${cx} ${cy - 30} ${L} ${cy - 6}Z`;
      case "quiff": return `M${L - 2} ${cy - 4} Q${L - 4} ${cy - 44} ${cx + 6} ${cy - 54} Q${R + 8} ${cy - 42} ${R + 2} ${cy - 4} Q${cx} ${cy - 30} ${L - 2} ${cy - 4}Z`;
      default: return `M${L - 2} ${cy - 2} Q${L - 4} ${cy - 44} ${cx} ${cy - 44} Q${R + 4} ${cy - 44} ${R + 2} ${cy - 2} Q${cx} ${cy - 28} ${L - 2} ${cy - 2}Z`;
    }
  }

  /** Devuelve el SVG de una foto. kind: retrato | tres-cuartos | formal | casa */
  function photoSVG(p, kind) {
    const L = p.look, id = p.id + kind.replace(/\W/g, "");
    const turn = kind === "tres-cuartos" ? 9 : 0;             // la cara gira hacia un lado
    const cx = 100 + turn, cy = kind === "retrato" ? 104 : 96, w = 34 * L.face;
    const bg = {
      retrato: `<rect width="200" height="250" fill="url(#g${id})"/>`,
      "tres-cuartos": `<rect width="200" height="250" fill="#0d1020"/><circle cx="160" cy="40" r="70" fill="${L.accent[0]}" opacity=".25"/>`,
      formal: `<rect width="200" height="250" fill="#141826"/><rect x="0" y="0" width="200" height="250" fill="url(#g${id})" opacity=".18"/>`,
      casa: `<rect width="200" height="250" fill="#2a1f1a"/><rect x="0" y="170" width="200" height="80" fill="#3d2b22"/><rect x="128" y="30" width="44" height="58" rx="4" fill="#f6d9a8" opacity=".55"/><rect x="10" y="150" width="70" height="40" rx="10" fill="#5a3b2e"/>`,
    }[kind];
    const outfit = kind === "formal"
      ? `<path d="M30 250c6-56 34-80 70-80s64 24 70 80z" fill="#1c2233"/><path d="M92 172l8 30 8-30z" fill="#f4f4f6"/><path d="M100 184l-5 8 5 30 5-30z" fill="${L.accent[1]}"/>`
      : kind === "casa"
        ? `<path d="M28 250c6-54 36-78 72-78s66 24 72 78z" fill="#c9b8a6"/>`
        : `<path d="M28 250c6-54 36-78 72-78s66 24 72 78z" fill="url(#g${id})"/>`;
    const eyeY = cy + 2, eo = 13 * L.face;
    const eyes = `<ellipse cx="${cx - eo + turn * 0.3}" cy="${eyeY}" rx="4" ry="4.6" fill="${L.eyes}"/><ellipse cx="${cx + eo + turn * 0.3}" cy="${eyeY}" rx="${turn ? 3.2 : 4}" ry="4.6" fill="${L.eyes}"/>`;
    const glasses = L.glasses ? `<g fill="none" stroke="#11141c" stroke-width="2.4"><circle cx="${cx - eo + turn * 0.3}" cy="${eyeY}" r="9"/><circle cx="${cx + eo + turn * 0.3}" cy="${eyeY}" r="9"/><path d="M${cx - eo + 9 + turn * 0.3} ${eyeY}h${2 * eo - 18}"/></g>` : "";
    const freckles = L.freckles ? `<g fill="#8a4b2c" opacity=".45">${[-16, -10, 10, 16].map((d) => `<circle cx="${cx + d + turn * 0.3}" cy="${eyeY + 13}" r="1.2"/>`).join("")}</g>` : "";
    const beard = L.beard ? `<path d="M${cx - w + 6} ${cy + 14} Q${cx} ${cy + 60} ${cx + w - 6} ${cy + 14} Q${cx} ${cy + 40} ${cx - w + 6} ${cy + 14}Z" fill="${L.hair}" opacity=".9"/>` : "";
    const smile = kind === "casa" ? `<path d="M${cx - 10 + turn * 0.3} ${cy + 24} Q${cx + turn * 0.3} ${cy + 34} ${cx + 10 + turn * 0.3} ${cy + 24}" stroke="#7a3a2a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
      : `<path d="M${cx - 8 + turn * 0.3} ${cy + 25} Q${cx + turn * 0.3} ${cy + 30} ${cx + 8 + turn * 0.3} ${cy + 25}" stroke="#7a3a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    const nose = turn ? `<path d="M${cx + 4} ${cy + 6} q6 8 -1 12" stroke="#00000033" stroke-width="2" fill="none"/>` : `<path d="M${cx} ${cy + 8} q3 6 0 9" stroke="#00000030" stroke-width="2" fill="none"/>`;
    return `<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${p.name}: foto ${kind} (ilustración)">
<defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L.accent[0]}"/><stop offset="1" stop-color="${L.accent[1]}"/></linearGradient></defs>
${bg}${outfit}<rect x="${cx - 12}" y="${cy + 30}" width="24" height="26" fill="${L.skin}"/>
<ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${40 * L.face}" fill="${L.skin}"/>
${beard}<path d="${hairPath(L.hairStyle, cx, cy, w)}" fill="${L.hair}"/>${eyes}${glasses}${freckles}${nose}${smile}
</svg>`;
  }

  global.Profiles146 = { TOTAL, PHOTO_BASE, MODE_LABEL, PHOTO_KINDS, generate, makeProfile, rng, photoSVG, SIGNS, KIDS, CITIES };
})(window);
