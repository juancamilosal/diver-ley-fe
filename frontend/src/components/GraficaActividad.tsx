"use client";

import { useState } from "react";
import { fechaCorta } from "@/lib/formato";

/** Actividad diaria (lecciones + evaluaciones). Una sola serie: sin leyenda. */
export function GraficaActividad({ datos }: { datos: { dia: string; lecciones: number; intentos: number }[] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const totales = datos.map((d) => d.lecciones + d.intentos);
  const maximo = Math.max(4, ...totales);
  // Escala con números redondos para la guía.
  const tope = Math.ceil(maximo / 4) * 4;
  const alto = 160;
  return (
    <div>
      <div className="relative flex gap-2">
        {/* Eje y */}
        <div className="flex w-6 flex-col justify-between text-right text-[11px] text-gris-oscuro" style={{ height: alto }}>
          <span>{tope}</span>
          <span>{tope / 2}</span>
          <span>0</span>
        </div>
        <div className="relative flex-1" style={{ height: alto }}>
          {/* Guías recesivas */}
          {[0, 0.5, 1].map((p) => (
            <div key={p} className="absolute inset-x-0 border-t border-gris" style={{ top: `${p * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {datos.map((d, i) => {
              const total = totales[i];
              return (
                <div
                  key={d.dia}
                  className="relative flex h-full flex-1 cursor-default items-end justify-center"
                  onMouseEnter={() => setActivo(i)}
                  onMouseLeave={() => setActivo(null)}
                  onFocus={() => setActivo(i)}
                  onBlur={() => setActivo(null)}
                  tabIndex={0}
                  aria-label={`${fechaCorta(d.dia)}: ${d.lecciones} lecciones y ${d.intentos} evaluaciones`}
                >
                  <div
                    className={`w-full max-w-7 rounded-t-[4px] transition-colors ${activo === i ? "bg-verde-oscuro" : "bg-verde"}`}
                    style={{ height: `${(total / tope) * 100}%`, minHeight: total > 0 ? 3 : 0 }}
                  />
                  {activo === i && (
                    <div className="pointer-events-none absolute bottom-full z-10 mb-2 w-max rounded-xl bg-navy px-3 py-2 text-xs text-white shadow-lg">
                      <p className="font-bold">{fechaCorta(d.dia)}</p>
                      <p>{d.lecciones} lecciones</p>
                      <p>{d.intentos} evaluaciones</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-2 ml-8 flex justify-between text-[11px] text-gris-oscuro">
        <span>{fechaCorta(datos[0].dia)}</span>
        <span>Hoy</span>
      </div>
      <table className="sr-only">
        <caption>Actividad por día</caption>
        <thead>
          <tr>
            <th>Día</th>
            <th>Lecciones</th>
            <th>Evaluaciones</th>
          </tr>
        </thead>
        <tbody>
          {datos.map((d) => (
            <tr key={d.dia}>
              <td>{d.dia}</td>
              <td>{d.lecciones}</td>
              <td>{d.intentos}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
