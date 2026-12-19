// Configuración de marca y negocio. Los precios y límites "reales" viven en la tabla
// app_settings (editable desde /admin/ajustes); aquí solo están los valores por defecto
// y los textos de presentación.
export const site = {
  name: "Su Corazón",
  shortName: "Su Corazón",
  tagline: "Conoce su corazón",
  description:
    "Plataforma de citas para mayores de 18 años. Conoce personas, descubre nuevas conexiones y encuentra a alguien especial.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hola@example.com",
  locale: "es_ES",
};

export type PlanId = "free" | "premium" | "vip";

export const plans: Record<PlanId, { name: string; defaultPriceCents: number; features: string[]; highlight?: boolean }> = {
  free: {
    name: "Gratis",
    defaultPriceCents: 0,
    features: [
      "Crear tu perfil y subir fotos",
      "Descubrir personas",
      "Me gusta limitados al día",
      "Coincidencias y chat con ellas",
    ],
  },
  premium: {
    name: "Premium",
    defaultPriceCents: 999,
    highlight: true,
    features: [
      "Muchos más Me gusta al día",
      "Ver quién te ha dado Me gusta",
      "Filtros avanzados",
      "Deshacer la última acción",
      "1 destacado de perfil al mes",
    ],
  },
  vip: {
    name: "VIP",
    defaultPriceCents: 1999,
    features: [
      "Todo lo de Premium",
      "Me gusta prácticamente ilimitados",
      "5 destacados de perfil al mes",
      "Insignia VIP en tu perfil",
      "Atención prioritaria",
    ],
  },
};

export const relationshipGoals = {
  serious: "Relación estable",
  casual: "Algo casual",
  friendship: "Amistad",
  unsure: "Aún no lo sé",
} as const;

export const genders = {
  woman: "Mujer",
  man: "Hombre",
  nonbinary: "No binario",
  other: "Otro",
} as const;

export const reportReasons = {
  fake: "Perfil falso o suplantación",
  scam: "Estafa o petición de dinero",
  harassment: "Acoso o amenazas",
  inappropriate: "Contenido inapropiado",
  underage: "Posible menor de edad",
  spam: "Spam o publicidad",
  other: "Otro motivo",
} as const;

// Ciudades con coordenadas del CENTRO (nunca ubicaciones exactas) para la distancia aproximada.
export const cities: { name: string; lat: number; lon: number }[] = [
  { name: "Madrid", lat: 40.4168, lon: -3.7038 },
  { name: "Barcelona", lat: 41.3874, lon: 2.1686 },
  { name: "Valencia", lat: 39.4699, lon: -0.3763 },
  { name: "Sevilla", lat: 37.3891, lon: -5.9845 },
  { name: "Zaragoza", lat: 41.6488, lon: -0.8891 },
  { name: "Málaga", lat: 36.7213, lon: -4.4214 },
  { name: "Murcia", lat: 37.9922, lon: -1.1307 },
  { name: "Palma", lat: 39.5696, lon: 2.6502 },
  { name: "Las Palmas", lat: 28.1235, lon: -15.4363 },
  { name: "Bilbao", lat: 43.263, lon: -2.935 },
  { name: "Alicante", lat: 38.3452, lon: -0.481 },
  { name: "Benidorm", lat: 38.5411, lon: -0.1225 },
  { name: "Córdoba", lat: 37.8882, lon: -4.7794 },
  { name: "Valladolid", lat: 41.6523, lon: -4.7245 },
  { name: "Vigo", lat: 42.2406, lon: -8.7207 },
  { name: "Gijón", lat: 43.5322, lon: -5.6611 },
  { name: "A Coruña", lat: 43.3623, lon: -8.4115 },
  { name: "Granada", lat: 37.1773, lon: -3.5986 },
  { name: "Santa Cruz de Tenerife", lat: 28.4636, lon: -16.2518 },
  { name: "San Sebastián", lat: 43.3183, lon: -1.9812 },
  { name: "Pamplona", lat: 42.8125, lon: -1.6458 },
  { name: "Santander", lat: 43.4623, lon: -3.8099 },
  { name: "Salamanca", lat: 40.9701, lon: -5.6635 },
  { name: "Cádiz", lat: 36.527, lon: -6.2886 },
];

export function formatPrice(cents: number, currency = "eur") {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}

export function ageFrom(birthdate: string) {
  const b = new Date(birthdate);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

export const zodiacSigns = {
  aries: "Aries", tauro: "Tauro", geminis: "Géminis", cancer: "Cáncer", leo: "Leo", virgo: "Virgo",
  libra: "Libra", escorpio: "Escorpio", sagitario: "Sagitario", capricornio: "Capricornio", acuario: "Acuario", piscis: "Piscis",
} as const;
export const hasKidsOptions = { no: "No tengo hijos", si: "Sí, tengo hijos", prefiero_no_decir: "Prefiero no decirlo" } as const;
export const wantsKidsOptions = { si: "Sí, quiero", no: "No quiero", quizas: "Quizás / aún no lo sé", prefiero_no_decir: "Prefiero no decirlo" } as const;
