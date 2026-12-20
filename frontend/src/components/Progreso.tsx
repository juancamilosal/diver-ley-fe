"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { type Progreso, type TemaRuta } from "@/lib/api";
import { descargar, enviarPendientes } from "@/lib/pendientes";
import { useDatos } from "@/lib/useDatos";

interface DatosRuta {
  progreso: Progreso;
  temas: TemaRuta[];
}

const Contexto = createContext<{ ruta: DatosRuta | null; error: string | null; recargar: () => void } | null>(null);

// Cuántas lecciones se dejan listas para estudiar sin conexión.
const MAX_DESCARGAS = 12;
// Las pestañas y sus datos, para verlas sin conexión como quedaron la última vez.
const PANTALLAS = ["/app", "/app/leccion", "/app/evaluaciones", "/app/liga", "/app/perfil", "/api/yo", "/api/app/evaluaciones", "/api/app/ranking?periodo=semana", "/api/app/perfil"];

/** Ruta y progreso del colaborador, compartidos por el marco y las pantallas. */
export function ConProgreso({ children }: { children: ReactNode }) {
  const { datos, error, recargar } = useDatos<DatosRuta>("/app/ruta");

  // Lo que se terminó sin conexión se envía al entrar y al volver la conexión.
  useEffect(() => {
    const enviar = () => enviarPendientes().then((n) => n > 0 && recargar());
    enviar();
    window.addEventListener("online", enviar);
    return () => window.removeEventListener("online", enviar);
  }, [recargar]);

  // Las lecciones abiertas quedan guardadas, empezando por la que sigue.
  useEffect(() => {
    if (!datos || !navigator.onLine) return;
    const lecciones = datos.temas.flatMap((t) => t.lecciones).filter((l) => l.estado !== "bloqueada");
    const orden = [...lecciones.filter((l) => l.estado !== "completada"), ...lecciones.filter((l) => l.estado === "completada").reverse()];
    descargar([...PANTALLAS, ...orden.slice(0, MAX_DESCARGAS).map((l) => `/api/app/lecciones/${l.id}`)]);
  }, [datos]);

  return <Contexto.Provider value={{ ruta: datos, error: error?.message ?? null, recargar }}>{children}</Contexto.Provider>;
}

export function useProgreso() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useProgreso va dentro de <ConProgreso>");
  return c;
}
