"use client";

import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Modal } from "./ui";

// El navegador avisa cuando la app se puede instalar (Chrome, Edge y
// Android). Se guarda el aviso para lanzarlo desde nuestro botón.
interface AvisoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
let aviso: AvisoInstalar | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((o) => o());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    aviso = e as AvisoInstalar;
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    aviso = null;
    avisar();
  });
}

function suscribir(o: () => void) {
  oyentes.add(o);
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", o);
  return () => {
    oyentes.delete(o);
    mq.removeEventListener("change", o);
  };
}

type Estado = "instalada" | "lista" | "manual";
function estado(): Estado {
  const instalada = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return instalada ? "instalada" : aviso ? "lista" : "manual";
}

/** Cómo está la instalación en este dispositivo. En el servidor no se sabe. */
export function useInstalacion(): Estado | null {
  return useSyncExternalStore(suscribir, estado, () => null);
}

/** Registra el service worker (solo en producción, para no estorbar al programar). */
export function RegistrarApp() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

function Paso({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy font-titulo text-sm font-bold text-white">{n}</span>
      <span className="pt-0.5 text-[15px] leading-snug">{children}</span>
    </li>
  );
}

const icono = "mx-0.5 inline-block align-[-3px] text-verde";

function Guia({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [sistema, setSistema] = useState<"iphone" | "android" | "computador">("android");
  const [abiertoAntes, setAbiertoAntes] = useState(false);
  if (abierto !== abiertoAntes) {
    setAbiertoAntes(abierto);
    if (abierto) {
      const ua = navigator.userAgent;
      const esApple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      setSistema(esApple ? "iphone" : /Android/.test(ua) ? "android" : "computador");
    }
  }
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Instalar DiverLey" ancho="max-w-md">
      <p className="text-sm text-texto-suave">Queda con su ícono en tu pantalla de inicio, como cualquier app. No necesitas tienda.</p>
      <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-gris p-1">
        {(
          [
            ["android", "Android"],
            ["iphone", "iPhone"],
            ["computador", "Computador"],
          ] as const
        ).map(([s, t]) => (
          <button key={s} type="button" onClick={() => setSistema(s)} className={`rounded-lg py-2 text-sm font-medium transition ${sistema === s ? "bg-white text-texto shadow-sm" : "text-texto-suave"}`}>
            {t}
          </button>
        ))}
      </div>
      <ol className="mt-5 space-y-4">
        {sistema === "iphone" && (
          <>
            <Paso n={1}>
              Abre esta página en <b>Safari</b>.
            </Paso>
            <Paso n={2}>
              Toca <b>Compartir</b> <Share size={17} className={icono} /> en la barra del navegador.
            </Paso>
            <Paso n={3}>
              Elige <b>Agregar a inicio</b> <PlusSquare size={17} className={icono} /> y confirma con <b>Agregar</b>.
            </Paso>
          </>
        )}
        {sistema === "android" && (
          <>
            <Paso n={1}>
              Abre esta página en <b>Chrome</b>.
            </Paso>
            <Paso n={2}>
              Toca el menú <MoreVertical size={17} className={icono} /> arriba a la derecha.
            </Paso>
            <Paso n={3}>
              Elige <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.
            </Paso>
          </>
        )}
        {sistema === "computador" && (
          <>
            <Paso n={1}>
              Abre esta página en <b>Chrome</b> o <b>Edge</b>.
            </Paso>
            <Paso n={2}>
              Haz clic en <b>Instalar</b> <Download size={17} className={icono} /> al final de la barra de direcciones.
            </Paso>
            <Paso n={3}>
              Confirma con <b>Instalar</b>. DiverLey se abre en su propia ventana.
            </Paso>
          </>
        )}
      </ol>
    </Modal>
  );
}

/** Botón "Instalar la app". No aparece si ya está instalada. */
export function BotonInstalar({ className = "", children }: { className?: string; children?: ReactNode }) {
  const est = useInstalacion();
  const [guia, setGuia] = useState(false);
  if (est === null || est === "instalada") return null;
  const instalar = async () => {
    if (!aviso) return setGuia(true);
    await aviso.prompt();
    const { outcome } = await aviso.userChoice;
    if (outcome === "accepted") aviso = null;
    avisar();
  };
  return (
    <>
      <button type="button" onClick={instalar} className={className}>
        {children ?? (
          <>
            <Smartphone size={17} /> Instalar la app
          </>
        )}
      </button>
      <Guia abierto={guia} onCerrar={() => setGuia(false)} />
    </>
  );
}

const CLAVE_CERRADO = "diverley.instalar.cerrado";
const sinCambios = () => () => {};

/** Invitación a instalar, para la ruta del colaborador. Se puede cerrar. */
export function InvitacionInstalar() {
  const est = useInstalacion();
  const cerradoAntes = useSyncExternalStore(
    sinCambios,
    () => localStorage.getItem(CLAVE_CERRADO) === "1",
    () => true,
  );
  const [cerrado, setCerrado] = useState(false);
  if (est === null || est === "instalada" || cerrado || cerradoAntes) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-verde/25 bg-white p-3 shadow-tarjeta">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-verde-suave text-verde">
        <Smartphone size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-tight font-semibold">Instala DiverLey en tu celular</p>
        <p className="text-xs text-texto-suave">Ábrela con un toque y estudia sin conexión.</p>
      </div>
      <BotonInstalar className="shrink-0 rounded-xl bg-verde px-3.5 py-2 text-sm font-semibold text-white">Instalar</BotonInstalar>
      <button
        type="button"
        aria-label="Cerrar"
        className="shrink-0 rounded-lg p-1 text-gris-oscuro hover:bg-gris"
        onClick={() => {
          localStorage.setItem(CLAVE_CERRADO, "1");
          setCerrado(true);
        }}
      >
        <X size={18} />
      </button>
    </div>
  );
}
