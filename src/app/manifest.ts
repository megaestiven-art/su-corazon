import type { MetadataRoute } from "next";
import { site } from "@/config/site";

// Preparado para PWA (instalable). Para modo sin conexión añadir un service worker más adelante.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.shortName,
    description: site.description,
    start_url: "/inicio",
    display: "standalone",
    background_color: "#fff7f2",
    theme_color: "#e3001b",
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/corazon.png", sizes: "640x640", type: "image/png", purpose: "any" },
    ],
  };
}
