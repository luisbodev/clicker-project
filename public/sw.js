/* Incrementá la versión cuando cambien los recursos de desconexión o identidad. */
const CACHE_PREFIX = "clicker-offline-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const OFFLINE_PATH = "/offline.html";

// Lista cerrada: no incluye páginas de la app, datos de viajes, APIs ni sesiones.
const OFFLINE_ASSETS = [
  { path: OFFLINE_PATH, type: "text/html" },
  { path: "/favicon.svg", type: "image/svg+xml" },
  { path: "/logo.svg", type: "image/svg+xml" },
  { path: "/icons/icon.svg", type: "image/svg+xml" },
  { path: "/icons/icon-192.png", type: "image/png" },
  { path: "/icons/icon-512.png", type: "image/png" },
  { path: "/icons/maskable-512.png", type: "image/png" },
  { path: "/icons/apple-touch-icon.png", type: "image/png" },
];
const STATIC_PATHS = new Set(OFFLINE_ASSETS.map((asset) => asset.path));

async function prepareOfflineAssets() {
  const assets = await Promise.all(
    OFFLINE_ASSETS.map(async (asset) => {
      // Omitir credenciales evita precargar respuestas ligadas a una sesión.
      // Un redirect de autenticación debe fallar, nunca entrar en la caché.
      const response = await fetch(
        new Request(new URL(asset.path, self.location.origin), {
          credentials: "omit",
          redirect: "error",
          cache: "reload",
        }),
      );
      const contentType = (response.headers.get("content-type") || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      const cacheControl = response.headers.get("cache-control") || "";

      if (
        !response.ok ||
        response.redirected ||
        contentType !== asset.type ||
        /\b(?:private|no-store)\b/i.test(cacheControl)
      ) {
        throw new Error(`No se pudo preparar el recurso público ${asset.path}`);
      }

      // También rechazamos una página de acceso servida mediante un rewrite.
      if (
        asset.path === OFFLINE_PATH &&
        !(await response.clone().text()).includes('data-clicker-offline="v1"')
      ) {
        throw new Error("La pantalla de desconexión no es el recurso esperado.");
      }

      return { path: asset.path, response };
    }),
  );

  const cache = await caches.open(CACHE_NAME);
  await Promise.all(
    assets.map(({ path, response }) => cache.put(path, response)),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(prepareOfflineAssets().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

async function offlineResponse() {
  let page;

  try {
    const cache = await caches.open(CACHE_NAME);
    page = await cache.match(OFFLINE_PATH);
  } catch {
    // La navegación sigue teniendo una salida si el navegador vació el storage.
  }

  return new Response(
    page
      ? page.body
      : '<!doctype html><html lang="es-SV"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión · Clicker</title><body><main><h1>Necesitás conexión para buscar o solicitar un asiento</h1><p>Si estabas solicitando un asiento, revisá su estado al reconectarte. Esta pantalla no confirma una solicitud.</p><a href="/">Recargar Clicker</a></main></body></html>',
    {
      status: 503,
      statusText: "Service Unavailable",
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

async function navigateFromNetwork(request) {
  try {
    // Tampoco reutilizamos HTML de la caché HTTP para mostrar viajes viejos.
    // No guardamos ni reintentamos navegaciones o transacciones.
    return await fetch(request, { cache: "no-store" });
  } catch {
    return offlineResponse();
  }
}

async function publicAsset(request) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
  } catch {
    // Si Cache Storage no está disponible, el recurso se pide normalmente.
  }

  // Sin escritura en runtime: una respuesta de red nunca amplía la lista.
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    request.headers.has("authorization") ||
    request.headers.has("range") ||
    url.pathname === "/api" ||
    url.pathname.startsWith("/api/") ||
    url.pathname === "/auth" ||
    url.pathname.startsWith("/auth/")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navigateFromNetwork(request));
    return;
  }

  if (!url.search && STATIC_PATHS.has(url.pathname)) {
    event.respondWith(publicAsset(request));
  }
});
