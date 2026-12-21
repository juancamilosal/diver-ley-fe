import type { PreguntaConClave, PreguntaVisible, Respuesta } from "./preguntas";
// Cliente de la API en Go. Todas las rutas van por /api en el mismo
// dominio (Next las reenvía) y la sesión viaja en una cookie httpOnly.

export class ErrorAPI extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export async function api<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, {
      method: opciones.metodo ?? (opciones.cuerpo === undefined ? "GET" : "POST"),
      headers: opciones.cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ErrorAPI(0, "No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.");
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !ruta.startsWith("/auth")) {
      // Recarga completa a propósito: limpia el estado de la sesión anterior.
      window.location.href = window.location.pathname.startsWith("/plataforma") ? "/plataforma/ingresar" : "/ingresar";
    }
    throw new ErrorAPI(res.status, datos.error ?? "Algo falló. Intenta de nuevo.");
  }
  return datos as T;
}

// ---------------------------------------------------------------------------
// Tipos (los mismos nombres que devuelve la API)

export type Rol = "admin" | "colaborador" | "plataforma";

export interface Usuario {
  id: string;
  rol: Rol;
  nombre: string;
  email: string | null;
  documento: string | null;
  cargo: string;
  area: string;
  empresa: { id: string; razonSocial: string; codigo: string; vigente: boolean };
  /** La contraseña se la puso otra persona: crea la suya al ingresar. */
  claveProvisional: boolean;
}

export interface Plan {
  id: string;
  nombre: string;
  descripcion: string;
  maxColaboradores: number;
  precioMensual: number;
  precioAnual: number;
}

export interface Pago {
  id: string;
  planId: string;
  periodo: string;
  valor: number;
  estado: string;
  proveedor: string;
  referencia: string;
  creado: string;
  /** Estado tal como lo da la pasarela, por ejemplo "rejected cc_rejected_insufficient_amount". */
  detalle: string;
  /** Id del pago en la pasarela (operación de Mercado Pago). */
  idProveedor: string;
  /** Número de la cuenta de cobro; solo en pagos aprobados. */
  numeroCobro: number | null;
  /** Pago hecho en el servicio de pruebas: no es real. */
  prueba: boolean;
}

export type Pasarela = "simulado" | "mercadopago";

/** GET /pagos/config: pasarela activa y si es el sitio de pruebas. */
export interface ConfigPagos {
  pasarela: Pasarela;
  sitioPruebas: boolean;
}

/** Respuesta al pagar o verificar un pago: la suscripción y el pago. */
export interface RespuestaPago extends Suscripcion {
  pagoId?: string;
  pagoEstado?: "aprobado" | "pendiente" | "rechazado" | "reembolsado";
  /** Página de la pasarela a la que hay que ir a pagar. */
  pagoUrl?: string;
}

export interface Suscripcion {
  plan: Plan;
  estado: "prueba" | "activa" | "cancelada";
  periodo: "mensual" | "anual";
  inicio: string;
  fin: string;
  vigente: boolean;
  diasRestantes: number;
  colaboradoresActivos: number;
  pagos: Pago[] | null;
  planes: Plan[] | null;
  pasarela: Pasarela;
  /** Los pagos aprobados tienen cuenta de cobro en PDF. */
  cuentaCobro: boolean;
}

export interface Empresa {
  id: string;
  razonSocial: string;
  nit: string;
  sector: string;
  ciudad: string;
  direccion: string;
  telefono: string;
  numEmpleados: string;
  codigo: string;
  creada: string;
}

export interface Colaborador {
  id: string;
  nombre: string;
  email: string | null;
  documento: string | null;
  cargo: string;
  area: string;
  activo: boolean;
  xp: number;
  xpSemana: number;
  racha: number;
  ultimaPractica: string | null;
  leccionesCompletadas: number;
  totalLecciones: number;
  avance: number;
  promedioEvaluaciones: number | null;
  evaluacionesAprobadas: number;
  evaluacionesPresentadas: number;
  creado: string;
}

export interface IntentoResumen {
  id: string;
  evaluacion: string;
  evaluacionId: string;
  puntaje: number | null;
  aprobado: boolean | null;
  aciertos: number | null;
  total: number;
  inicio: string;
  fin: string | null;
}

export interface AvanceTema {
  id: string;
  titulo: string;
  completadas: number;
  total: number;
}

export interface DetalleColaborador extends Colaborador {
  temas: AvanceTema[] | null;
  intentos: IntentoResumen[] | null;
  practicas: { leccion: string; tema: string; aciertos: number; total: number; xp: number; fecha: string }[] | null;
}

export type { TipoPregunta } from "./preguntas";

/** Pregunta de una lección o de una evaluación (estas llevan el tema). */
export interface Pregunta extends PreguntaConClave {
  id?: string;
  tema?: string;
  explicacion: string;
  fuente: string;
}

export interface Leccion {
  id?: string;
  titulo: string;
  preguntas: Pregunta[];
}

export interface Tema {
  id: string;
  titulo: string;
  norma: string;
  descripcion: string;
  tipo: "norma" | "procedimiento";
  orden: number;
  publicado: boolean;
  creado: string;
  totalLecciones: number;
  totalPreguntas: number;
  lecciones?: Leccion[];
}

export type PreguntaEvaluacion = Pregunta & { tema: string };

export interface Evaluacion {
  id: string;
  titulo: string;
  descripcion: string;
  temaId: string | null;
  tema: string | null;
  duracionMin: number;
  puntajeMinimo: number;
  intentosMax: number;
  fechaLimite: string | null;
  publicada: boolean;
  creada: string;
  totalPreguntas: number;
  presentaron: number;
  aprobaron: number;
  promedio: number | null;
  preguntas?: PreguntaEvaluacion[];
}

export interface AvanceArea {
  area: string;
  colaboradores: number;
  avance: number;
  xpSemana: number;
  alDia: number;
}

export interface Resumen {
  suscripcion: Suscripcion;
  totales: {
    colaboradores: number;
    maxColaboradores: number;
    activosSemana: number;
    avancePromedio: number;
    promedioEval: number | null;
    xpSemana: number;
    temasPublicados: number;
  };
  destacados: Colaborador[];
  porReforzar: Colaborador[];
  porArea: AvanceArea[];
  evaluaciones: Evaluacion[];
  actividad: { dia: string; lecciones: number; intentos: number }[];
}

// Colaborador

export interface Progreso {
  xp: number;
  xpSemana: number;
  xpHoy: number;
  metaDiaria: number;
  racha: number;
  leccionesCompletadas: number;
  totalLecciones: number;
}

export type EstadoLeccion = "completada" | "actual" | "disponible" | "bloqueada";

export interface TemaRuta {
  id: string;
  titulo: string;
  norma: string;
  descripcion: string;
  tipo: "norma" | "procedimiento";
  completo: boolean;
  lecciones: { id: string; titulo: string; preguntas: number; minutos: number; estado: EstadoLeccion }[];
}

export interface LeccionJuego {
  id: string;
  titulo: string;
  estado: EstadoLeccion;
  tema: { id: string; titulo: string; norma: string; tipo: string };
  preguntas: Pregunta[];
}

export interface FinLeccion {
  xp: number;
  precision: number;
  progreso: Progreso;
  temaCompleto: boolean;
  tema: string;
}

export type EstadoEvaluacion = "pendiente" | "en_curso" | "aprobada" | "reprobada" | "vencida";

export interface EvaluacionColaborador {
  id: string;
  titulo: string;
  descripcion: string;
  tema: string | null;
  duracionMin: number;
  puntajeMinimo: number;
  intentosMax: number;
  fechaLimite: string | null;
  preguntas: number;
  intentos: number;
  mejorPuntaje: number | null;
  aprobada: boolean;
  enCurso: string | null;
  ultimoIntento: string | null;
  estado: EstadoEvaluacion;
}

export interface IntentoEnCurso {
  intentoId: string;
  evaluacion: EvaluacionColaborador;
  inicio: string;
  vence: string;
  ahora: string;
  preguntas: (PreguntaVisible & { id: string; tema: string })[];
}

export interface Calificacion {
  aciertos: number;
  total: number;
  puntaje: number;
  aprobado: boolean;
  nivel: "preparado" | "por_reforzar" | "critico";
  porTema: { tema: string; aciertos: number; total: number }[];
}

export interface Revision {
  id: string;
  evaluacionId: string;
  titulo: string;
  calificacion: Calificacion;
  xp: number;
  inicio: string;
  fin: string;
  preguntas: (PreguntaEvaluacion & { id: string; respuesta: Respuesta | null; acerto: boolean })[];
  evaluacion: EvaluacionColaborador | null;
}

export interface PuestoRanking {
  posicion: number;
  id: string;
  nombre: string;
  cargo: string;
  area: string;
  xp: number;
  racha: number;
  avance: number;
  esYo: boolean;
}

export interface Perfil {
  usuario: Usuario;
  progreso: Progreso;
  precision: number;
  practicas: number;
  temas: AvanceTema[] | null;
  certificados: { temaId: string; titulo: string; norma: string; fecha: string }[];
  calificaciones: IntentoResumen[];
  posicion: number;
  participantes: number;
}
