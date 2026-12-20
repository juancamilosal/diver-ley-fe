"use client";

import { Flame, Star } from "lucide-react";
import { useProgreso } from "./Progreso";

/** Racha, XP y meta diaria, como el encabezado de la app móvil. */
export function EstadoUsuario({ compacto = false }: { compacto?: boolean }) {
  const { ruta } = useProgreso();
  if (!ruta) return null;
  const p = ruta.progreso;
  const practicoHoy = p.xpHoy > 0;
  if (compacto)
    return (
      <div className="flex items-center gap-2">
        <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-titulo text-[15px] font-bold ${practicoHoy ? "bg-naranja-suave text-naranja" : "bg-gris text-gris-oscuro"}`} title="Racha de días">
          <Flame size={18} fill={practicoHoy ? "currentColor" : "none"} /> {p.racha}
        </span>
        <span className="flex items-center gap-1 rounded-full bg-dorado-suave px-2.5 py-1 font-titulo text-[15px] font-bold text-dorado-oscuro" title="XP en total">
          <Star size={18} fill="currentColor" className="text-dorado" /> {p.xp}
        </span>
      </div>
    );
  return (
    <div className={`flex items-center ${compacto ? "gap-4" : "gap-5"}`}>
      <span className={`flex items-center gap-1 font-titulo text-lg font-bold ${practicoHoy ? "text-naranja" : "text-gris-oscuro"}`} title="Racha de días">
        <Flame size={24} fill={practicoHoy ? "currentColor" : "none"} /> {p.racha}
      </span>
      <span className="flex items-center gap-1 font-titulo text-lg font-bold text-dorado" title="XP en total">
        <Star size={24} fill="currentColor" /> {p.xp}
      </span>
    </div>
  );
}
