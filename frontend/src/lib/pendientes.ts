// Lecciones terminadas sin conexión: se guardan en el celular y se envían
// al servidor cuando vuelve la conexión.
import { api, ErrorAPI } from "./api";

const CLAVE = "diverley.pendientes";

interface Pendiente {
  leccionId: string;
  aciertosPrimeraVez: number;
}

function leer(): Pendiente[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as Pendiente[];
  } catch {
    return [];
  }
}

export function guardarPendiente(p: Pendiente) {
  localStorage.setItem(CLAVE, JSON.stringify([...leer(), p]));
}

export function hayPendientes() {
  return leer().length > 0;
}

/** Envía lo pendiente. Devuelve cuántas lecciones quedaron guardadas en el servidor. */
export async function enviarPendientes(): Promise<number> {
  let enviadas = 0;
  let cola = leer();
  while (cola.length > 0) {
    const [p, ...resto] = cola;
    try {
      await api(`/app/lecciones/${p.leccionId}/completar`, { cuerpo: { aciertosPrimeraVez: p.aciertosPrimeraVez } });
      enviadas++;
    } catch (e) {
      // Sin conexión todavía: se deja para después. Si el servidor la rechaza, se descarta.
      if ((e as ErrorAPI).estado === 0) break;
    }
    cola = resto;
    localStorage.setItem(CLAVE, JSON.stringify(cola));
  }
  return enviadas;
}

/** Pide al service worker guardar estas direcciones para usarlas sin conexión. */
export function descargar(urls: string[]) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ tipo: "descargar", urls })).catch(() => {});
}

export function borrarDatosGuardados() {
  localStorage.removeItem(CLAVE);
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.controller?.postMessage({ tipo: "borrar-datos" });
}
