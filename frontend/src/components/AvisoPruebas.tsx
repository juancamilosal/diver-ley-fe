"use client";

import { FlaskConical } from "lucide-react";
import type { ConfigPagos } from "@/lib/api";
import { useDatos } from "@/lib/useDatos";

/** En el sitio de desarrollo (SITIO_PRUEBAS=true) recuerda que los pagos no son reales. */
export function AvisoPruebas() {
  const { datos } = useDatos<ConfigPagos>("/pagos/config");
  if (!datos?.sitioPruebas) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-1.5 bg-casco px-3 py-1 text-xs font-bold text-navy">
      <FlaskConical size={14} /> Sitio de pruebas · los pagos no son reales
    </div>
  );
}
