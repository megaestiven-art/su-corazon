import type { MetadataRoute } from "next";
import { site } from "@/config/site";

// Manifiesto PWA: la web se puede instalar en el móvil como una app.
// Para modo sin conexión habrá que añadir un service worker más adelante.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.shortName,
    description: "Plataforma de citas con rositas, coincidencias y chat privado.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#07070f",
    theme_color: "#00f0ff",
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Versión "maskable": el corazón deja margen para que Android pueda recortarlo en círculo o gota.
      { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
