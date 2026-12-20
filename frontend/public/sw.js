// Service worker de DiverLey: deja instalar la web como app y que el
// colaborador siga estudiando sin conexión con lo que ya descargó.
// Al cambiar la versión se borran las copias viejas.
const VERSION = "diverley-v1";
const ESTATICOS = `${VERSION}-estaticos`;
const PAGINAS = `${VERSION}-paginas`;
const DATOS = `${VERSION}-datos`;
const SIN_CONEXION = "/sin-conexion.html";
// La mascota se descarga completa: aparece en pantallas que se abren sin conexión.
const POSES = ["completa", "saludo", "tableta", "celebra", "libro", "portatil", "brazos", "corre", "escudo"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(ESTATICOS)
      .then((c) => c.addAll([SIN_CONEXION, "/marca/icono.png", ...POSES.map((p) => `/marca/pose-${p}.webp`)]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Primero la red; si no hay, la última copia guardada.
async function redPrimero(peticion, nombre) {
  const cache = await caches.open(nombre);
  try {
    const res = await fetch(peticion);
    if (res.ok && !res.redirected) cache.put(peticion.url, res.clone());
    return res;
  } catch (error) {
    // Las páginas se guardan sin lo que va después del "?" (la lección lleva ahí su id).
    const copia = (await cache.match(peticion.url)) ?? (peticion.mode === "navigate" ? await cache.match(peticion.url, { ignoreSearch: true }) : undefined);
    if (copia) return copia;
    throw error;
  }
}

// Primero la copia; sirve para archivos que no cambian (llevan su huella en el nombre).
async function copiaPrimero(peticion) {
  const cache = await caches.open(ESTATICOS);
  const copia = await cache.match(peticion.url);
  if (copia) return copia;
  const res = await fetch(peticion);
  if (res.ok) cache.put(peticion.url, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const peticion = e.request;
  if (peticion.method !== "GET") return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;
  const ruta = url.pathname;

  if (ruta.startsWith("/_next/static/") || ruta.startsWith("/marca/") || ruta.startsWith("/iconos/")) {
    e.respondWith(copiaPrimero(peticion));
    return;
  }
  // Solo los datos del colaborador se guardan para usarlos sin conexión.
  if (ruta.startsWith("/api/")) {
    if (ruta.startsWith("/api/app/") || ruta === "/api/yo") e.respondWith(redPrimero(peticion, DATOS));
    return;
  }
  if (ruta === "/app" || ruta.startsWith("/app/")) {
    e.respondWith(
      redPrimero(peticion, PAGINAS).catch(async () => {
        if (peticion.mode === "navigate") return (await caches.match(SIN_CONEXION)) ?? Response.error();
        return Response.error();
      }),
    );
    return;
  }
  if (peticion.mode === "navigate") {
    e.respondWith(fetch(peticion).catch(async () => (await caches.match(SIN_CONEXION)) ?? Response.error()));
  }
});

// La app pide descargar las lecciones disponibles y borrar los datos al salir.
self.addEventListener("message", (e) => {
  const m = e.data ?? {};
  if (m.tipo === "descargar" && Array.isArray(m.urls)) {
    e.waitUntil(
      (async () => {
        for (const u of m.urls) {
          const nombre = u.startsWith("/api/") ? DATOS : PAGINAS;
          try {
            const res = await fetch(u, { credentials: "same-origin" });
            if (!res.ok || res.redirected) continue;
            const copia = res.clone();
            await (await caches.open(nombre)).put(new URL(u, self.location.origin).href, res);
            // Una página sin su código no abre: se guardan también sus archivos.
            if (nombre === PAGINAS) {
              const archivos = new Set((await copia.text()).match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? []);
              const estaticos = await caches.open(ESTATICOS);
              for (const a of archivos) {
                const destino = new URL(a, self.location.origin).href;
                if (await estaticos.match(destino)) continue;
                const r = await fetch(destino);
                if (r.ok) await estaticos.put(destino, r);
              }
            }
          } catch {
            return; // Sin conexión: se intenta la próxima vez.
          }
        }
      })(),
    );
  }
  if (m.tipo === "borrar-datos") e.waitUntil(Promise.all([caches.delete(DATOS), caches.delete(PAGINAS)]));
});
