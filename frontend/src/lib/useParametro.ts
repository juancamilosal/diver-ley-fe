"use client";

import { useSyncExternalStore } from "react";

const nada = () => () => {};

/**
 * Lee un parámetro de la URL en el navegador. En el prerender devuelve
 * null, así la página no necesita useSearchParams ni Suspense.
 */
export function useParametro(nombre: string): string | null {
  return useSyncExternalStore(
    nada,
    () => new URLSearchParams(window.location.search).get(nombre),
    () => null,
  );
}
