"use client";

import { createContext, useContext, type ReactNode } from "react";
import { type Progreso, type TemaRuta } from "@/lib/api";
import { useDatos } from "@/lib/useDatos";

interface DatosRuta {
  progreso: Progreso;
  temas: TemaRuta[];
}

const Contexto = createContext<{ ruta: DatosRuta | null; error: string | null; recargar: () => void } | null>(null);

/** Ruta y progreso del colaborador, compartidos por el marco y las pantallas. */
export function ConProgreso({ children }: { children: ReactNode }) {
  const { datos, error, recargar } = useDatos<DatosRuta>("/app/ruta");
  return <Contexto.Provider value={{ ruta: datos, error: error?.message ?? null, recargar }}>{children}</Contexto.Provider>;
}

export function useProgreso() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useProgreso va dentro de <ConProgreso>");
  return c;
}
