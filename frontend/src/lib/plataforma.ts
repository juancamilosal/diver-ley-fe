// Tipos y ayudas del panel de la plataforma (el dueño de Diver_Ley).
import type { Colaborador, Empresa, Pago, Plan, Suscripcion } from "./api";

export interface AdminPlataforma {
  id: string;
  rol: "plataforma";
  nombre: string;
  email: string;
}

export interface EmpresaPlataforma extends Empresa {
  planId: string;
  plan: string;
  maxColaboradores: number;
  estado: "prueba" | "activa" | "cancelada";
  periodo: "mensual" | "anual";
  fin: string;
  vigente: boolean;
  diasRestantes: number;
  colaboradores: number;
  activos: number;
  admins: number;
  adminNombre: string | null;
  adminEmail: string | null;
  ultimaActividad: string | null;
  pagado: number;
}

export interface UsuarioPlataforma {
  id: string;
  empresaId: string;
  empresa: string;
  rol: "admin" | "colaborador";
  nombre: string;
  email: string | null;
  documento: string | null;
  cargo: string;
  area: string;
  activo: boolean;
  xp: number;
  ultimaPractica: string | null;
  creado: string;
}

export interface DetalleEmpresa {
  empresa: EmpresaPlataforma;
  suscripcion: Suscripcion;
  administradores: UsuarioPlataforma[];
  colaboradores: Colaborador[];
  contenido: { temas: number; lecciones: number; evaluaciones: number };
}

export interface PagoPlataforma extends Pago {
  empresaId: string;
  empresa: string;
}

export interface ResumenPlataforma {
  empresas: number;
  enPrueba: number;
  activas: number;
  canceladas: number;
  vencidas: number;
  porVencer: number;
  colaboradores: number;
  colaboradoresActivos: number;
  administradores: number;
  ingresoMensual: number;
  ingresosMes: number;
  ingresosTotal: number;
  practicasSemana: number;
  proximasVencer: EmpresaPlataforma[];
  recientes: EmpresaPlataforma[];
  ultimosPagos: PagoPlataforma[];
}

export type { Plan };

/** Estado para mostrar: una suscripción vencida cuenta como vencida, diga lo que diga su estado. */
export function estadoDe(e: { vigente: boolean; estado: string; diasRestantes: number }) {
  if (!e.vigente) return { texto: "Vencida", color: "bg-naranja-suave text-naranja-oscuro", clave: "vencida" } as const;
  if (e.estado === "prueba") return { texto: "Prueba", color: "bg-dorado-suave text-dorado-oscuro", clave: "prueba" } as const;
  if (e.estado === "cancelada") return { texto: "Cancelada", color: "bg-gris text-texto-suave", clave: "cancelada" } as const;
  return { texto: "Activa", color: "bg-verde-suave text-verde-oscuro", clave: "activa" } as const;
}

/**
 * Último día de la suscripción (aaaa-mm-dd, hora de Bogotá). La API guarda el
 * fin como el primer instante en que ya no está vigente.
 */
export function ultimoDia(fin: string): string {
  return new Date(new Date(fin).getTime() - 1).toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

/** "en 5 días", "hoy", "hace 3 días". */
export function venceEn(e: { vigente: boolean; diasRestantes: number; fin: string }): string {
  if (e.vigente) return e.diasRestantes <= 1 ? "vence hoy" : `faltan ${e.diasRestantes} días`;
  const dias = Math.floor((Date.now() - new Date(e.fin).getTime()) / 86_400_000);
  return dias <= 0 ? "venció hoy" : `venció hace ${dias} días`;
}

/** Fecha de hoy más n días o meses, como aaaa-mm-dd (para los atajos de la suscripción). */
export function sumarFecha(desde: string, dias: number, meses = 0): string {
  const [a, m, d] = desde.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1 + meses, d + dias));
  return f.toISOString().slice(0, 10);
}

export function hoyBogota(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}
