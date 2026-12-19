import type { MetadataRoute } from "next";
import { site } from "@/config/site";

const pages = ["", "/precios", "/como-funciona", "/seguridad", "/preguntas-frecuentes", "/sobre-nosotros", "/contacto", "/registro", "/login",
  "/legal/aviso-legal", "/legal/privacidad", "/legal/cookies", "/legal/terminos", "/legal/normas-comunidad"];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((p) => ({ url: `${site.url}${p}`, changeFrequency: p === "" ? "weekly" : "monthly", priority: p === "" ? 1 : 0.6 }));
}
