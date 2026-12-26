import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/chat", "/descubrir", "/inicio", "/cerca", "/encuentros", "/rositas", "/juegos", "/voz", "/preguntas", "/quieren-conocerte", "/conexiones", "/perfil", "/ajustes", "/notificaciones", "/u/", "/bienvenida", "/verificacion", "/suscripcion"] }],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
