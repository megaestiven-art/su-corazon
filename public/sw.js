// Service worker de Su Corazón.
// Basado en la versión "red primero" que propusiste, con un cambio de privacidad:
// solo se guardan en caché archivos públicos (estilos, scripts, iconos, imágenes de marca)
// y una página "sin conexión". Nunca se guardan chats, perfiles, fotos privadas ni respuestas
// de la API, para que no queden en el móvil si otra persona lo usa.
const CACHE_NAME = "su-corazon-v1";
const OFFLINE_URL = "/offline.html";
const STATIC_ASSETS = [OFFLINE_URL, "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/brand/corazon.webp"];

// Instalación: guarda los recursos base
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

// Activación: borra cachés de versiones antiguas
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

const isPublicAsset = (url) =>
  url.origin === self.location.origin &&
  (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/") ||
   url.pathname === "/manifest.webmanifest");

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Páginas: siempre de la red (datos privados y sesión). Sin conexión, página de aviso.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // Archivos públicos: red primero y copia en caché como respaldo.
  if (isPublicAsset(url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
  // Todo lo demás (API, Supabase, fotos privadas): sin tocar, directo a la red.
});
