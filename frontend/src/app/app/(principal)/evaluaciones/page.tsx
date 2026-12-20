"use client";

import { CalendarClock, ClipboardCheck, RotateCcw, Timer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Aviso, Boton, Cargando, Confirmar, Insignia, Tarjeta, Vacio, Mascota } from "@/components/ui";
import { type EstadoEvaluacion, type EvaluacionColaborador } from "@/lib/api";
import { fechaCorta } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

const insignias: Record<EstadoEvaluacion, { texto: string; color: string }> = {
  pendiente: { texto: "Pendiente", color: "bg-dorado-suave text-dorado-oscuro" },
  en_curso: { texto: "En curso", color: "bg-navy text-white" },
  aprobada: { texto: "Aprobada", color: "bg-verde-suave text-verde-oscuro" },
  reprobada: { texto: "No aprobada", color: "bg-naranja-suave text-naranja-oscuro" },
  vencida: { texto: "Vencida", color: "bg-gris text-texto-suave" },
};

export default function MisEvaluaciones() {
  const router = useRouter();
  const { datos, error } = useDatos<{ evaluaciones: EvaluacionColaborador[] }>("/app/evaluaciones");
  const [empezar, setEmpezar] = useState<EvaluacionColaborador | null>(null);
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;

  const pendientes = datos.evaluaciones.filter((e) => e.estado === "pendiente" || e.estado === "en_curso");
  const resto = datos.evaluaciones.filter((e) => !pendientes.includes(e));

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-verde-suave to-casco-suave py-5 pr-28 pl-5 sm:pr-36">
        <Mascota pose="tableta" alto={132} className="absolute right-3 -bottom-2" />
        <h1 className="text-[26px] leading-tight sm:text-3xl">Evaluaciones</h1>
        <p className="mt-1.5 text-sm leading-snug text-texto-suave sm:text-base">Como un simulacro de auditoría: sin pistas y con tiempo. Al terminar ves tu puntaje y la explicación de cada pregunta.</p>
      </div>

      {datos.evaluaciones.length === 0 && (
        <Vacio icono={<ClipboardCheck size={30} />} titulo="No tienes evaluaciones" texto="Cuando tu empresa publique una evaluación aparecerá aquí." />
      )}

      {[
        { titulo: "Por presentar", lista: pendientes },
        { titulo: "Presentadas", lista: resto },
      ].map(
        (g) =>
          g.lista.length > 0 && (
            <section key={g.titulo} className="space-y-3">
              <h2 className="text-lg">{g.titulo}</h2>
              {g.lista.map((e) => {
                const ins = insignias[e.estado];
                const puede = e.estado === "pendiente" || e.estado === "en_curso";
                return (
                  <Tarjeta key={e.id} className="p-5">
                    <div className="flex flex-wrap items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg">{e.titulo}</h3>
                          <Insignia color={ins.color}>{ins.texto}</Insignia>
                        </div>
                        {e.descripcion && <p className="mt-1 text-sm text-texto-suave">{e.descripcion}</p>}
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-texto-suave">
                          <span className="flex items-center gap-1">
                            <ClipboardCheck size={15} /> {e.preguntas} preguntas
                          </span>
                          <span className="flex items-center gap-1">
                            <Timer size={15} /> {e.duracionMin} min
                          </span>
                          <span>Aprueba con {e.puntajeMinimo} %</span>
                          <span className="flex items-center gap-1">
                            <RotateCcw size={15} /> {e.intentos}/{e.intentosMax} intentos
                          </span>
                          {e.fechaLimite && (
                            <span className="flex items-center gap-1">
                              <CalendarClock size={15} /> Hasta el {fechaCorta(e.fechaLimite)}
                            </span>
                          )}
                        </div>
                      </div>
                      {e.mejorPuntaje !== null && (
                        <div className="text-center">
                          <p className={`font-titulo text-3xl font-bold ${e.aprobada ? "text-verde" : "text-naranja"}`}>{e.mejorPuntaje} %</p>
                          <p className="text-xs text-texto-suave">mejor puntaje</p>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3">
                      {puede && (
                        <Boton onClick={() => (e.estado === "en_curso" ? router.push(`/app/evaluacion/${e.id}`) : setEmpezar(e))}>
                          {e.estado === "en_curso" ? "Continuar" : e.intentos > 0 ? "Intentar de nuevo" : "Empezar"}
                        </Boton>
                      )}
                      {e.ultimoIntento && (
                        <Link href={`/app/intentos/${e.ultimoIntento}`} className="inline-flex h-11 items-center px-2 text-sm font-medium text-verde hover:underline">
                          Ver revisión
                        </Link>
                      )}
                    </div>
                  </Tarjeta>
                );
              })}
            </section>
          ),
      )}

      <Confirmar
        abierto={empezar !== null}
        titulo={empezar?.titulo ?? ""}
        texto={
          empezar && (
            <>
              Tienes <b>{empezar.duracionMin} minutos</b> para {empezar.preguntas} preguntas. El tiempo empieza al abrirla y no se detiene si sales.
              Te quedan {empezar.intentosMax - empezar.intentos} de {empezar.intentosMax} intentos.
            </>
          )
        }
        accion="Empezar"
        variante="primario"
        onConfirmar={() => empezar && router.push(`/app/evaluacion/${empezar.id}`)}
        onCerrar={() => setEmpezar(null)}
      />
    </div>
  );
}
