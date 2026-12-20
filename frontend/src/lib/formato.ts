const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Valor en pesos colombianos: $ 390.000 */
export function pesos(valor: number): string {
  return "$ " + valor.toLocaleString("es-CO", { maximumFractionDigits: 0 });
}

function aFecha(f: string | Date): Date {
  if (f instanceof Date) return f;
  // Fechas sin hora (aaaa-mm-dd) se leen como día local, no UTC.
  if (/^\d{4}-\d{2}-\d{2}$/.test(f)) {
    const [a, m, d] = f.split("-").map(Number);
    return new Date(a, m - 1, d);
  }
  if (/^\d{4}-\d{2}-\d{2}T00:00:00Z$/.test(f)) return aFecha(f.slice(0, 10));
  return new Date(f);
}

/** 13 nov 2026 */
export function fechaCorta(f: string | Date): string {
  const d = aFecha(f);
  return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
}

/** 13 nov 2026, 10:42 a. m. */
export function fechaHora(f: string | Date): string {
  const d = aFecha(f);
  const h = d.getHours() % 12 === 0 ? 12 : d.getHours() % 12;
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${fechaCorta(d)}, ${h}:${min} ${d.getHours() < 12 ? "a. m." : "p. m."}`;
}

/** Hace cuánto: "hoy", "ayer", "hace 3 días". */
export function haceCuanto(f: string | null): string {
  if (!f) return "Nunca";
  const d = aFecha(f);
  const hoy = new Date();
  const dias = Math.round(
    (new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime() -
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
      86_400_000,
  );
  if (dias <= 0) return "Hoy";
  if (dias === 1) return "Ayer";
  return `Hace ${dias} días`;
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export const nombresNivel = {
  preparado: "Preparado",
  por_reforzar: "Por reforzar",
  critico: "Crítico",
} as const;

export function nivelDe(puntaje: number): keyof typeof nombresNivel {
  return puntaje >= 85 ? "preparado" : puntaje >= 60 ? "por_reforzar" : "critico";
}
