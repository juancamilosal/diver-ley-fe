"use client";

import { Award, CircleCheck, CircleX, Flame, Star, Target, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Aviso, Barra, Boton, Cargando, Confirmar } from "@/components/ui";
import { api, type FinLeccion, type LeccionJuego } from "@/lib/api";
import {
  actual,
  avance,
  nuevaSesion,
  precision,
  responder,
  respuestaCorrecta,
  siguiente,
  terminada,
  type EstadoSesion,
  type Respuesta,
} from "@/lib/sesionLeccion";

type Revision = { correcta: boolean } | null;

const titulos = {
  opcion: "Elige la respuesta correcta",
  vf: "¿Verdadero o falso?",
  completar: "Completa la frase",
  ordenar: "Ordena los pasos",
};

export default function PantallaLeccion() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [leccion, setLeccion] = useState<LeccionJuego | null>(null);
  const [error, setError] = useState("");
  const [sesion, setSesion] = useState<EstadoSesion | null>(null);
  const [eleccion, setEleccion] = useState<number | null>(null);
  const [orden, setOrden] = useState<number[]>([]);
  const [revision, setRevision] = useState<Revision>(null);
  const [fin, setFin] = useState<FinLeccion | null>(null);
  const [salir, setSalir] = useState(false);

  useEffect(() => {
    api<LeccionJuego>(`/app/lecciones/${id}`)
      .then((l) => {
        setLeccion(l);
        setSesion(nuevaSesion(l.preguntas));
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const pregunta = sesion && !terminada(sesion) ? actual(sesion) : null;
  const opciones = useMemo(() => (pregunta && sesion ? sesion.ordenes[pregunta.id!] : []), [pregunta, sesion]);
  const lista = pregunta && (pregunta.tipo === "ordenar" ? orden.length === pregunta.opciones.length : eleccion !== null);

  const comprobar = useCallback(() => {
    if (!sesion || !pregunta || revision || !lista) return;
    const r: Respuesta = pregunta.tipo === "ordenar" ? { tipo: "orden", indices: orden } : { tipo: "opcion", indice: eleccion! };
    const res = responder(sesion, r);
    setSesion(res.estado);
    setRevision({ correcta: res.correcta });
  }, [sesion, pregunta, revision, lista, orden, eleccion]);

  const continuar = useCallback(async () => {
    if (!sesion || !revision) return;
    const s = siguiente(sesion);
    setSesion(s);
    setRevision(null);
    setEleccion(null);
    setOrden([]);
    if (terminada(s)) {
      try {
        setFin(await api<FinLeccion>(`/app/lecciones/${id}/completar`, { cuerpo: { aciertosPrimeraVez: s.aciertosPrimeraVez } }));
      } catch (e) {
        setError((e as Error).message);
      }
    }
  }, [sesion, revision, id]);

  // Enter comprueba y continúa; los números eligen la opción.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (revision) continuar();
        else comprobar();
        return;
      }
      const n = Number(e.key);
      if (!revision && pregunta && pregunta.tipo !== "ordenar" && n >= 1 && n <= opciones.length) setEleccion(opciones[n - 1]);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [revision, continuar, comprobar, pregunta, opciones]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-4 p-6">
        <Aviso>{error}</Aviso>
        <Boton variante="secundario" onClick={() => router.push("/app")}>
          Volver a la ruta
        </Boton>
      </div>
    );
  }
  if (!leccion || !sesion) return <Cargando />;
  if (terminada(sesion)) return fin ? <Final fin={fin} sesion={sesion} onSeguir={() => router.push("/app")} /> : <Cargando texto="Guardando tu avance…" />;
  const p = pregunta!;

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-white">
      {/* Encabezado */}
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-6">
        <button onClick={() => setSalir(true)} className="rounded-xl p-1.5 text-gris-oscuro hover:bg-gris" aria-label="Salir de la lección">
          <X size={28} />
        </button>
        <Barra valor={avance(sesion) * 100} alto="h-4" />
        <span className="shrink-0 font-titulo font-bold text-texto-suave">
          {sesion.resueltas}/{sesion.total}
        </span>
      </header>

      {/* Pregunta */}
      <main key={`${p.id}-${sesion.indice}`} className="aparecer mx-auto w-full max-w-2xl flex-1 px-5 py-8">
        {sesion.falladas.includes(p.id!) && !revision && (
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-naranja-suave px-3 py-1 text-xs font-semibold text-naranja-oscuro uppercase">Repaso de un error</p>
        )}
        <p className="text-xs font-semibold tracking-[0.12em] text-verde uppercase">{titulos[p.tipo]}</p>

        {p.tipo === "completar" ? (
          <p className="mt-3 font-titulo text-2xl leading-relaxed font-bold md:text-[28px]">
            {p.enunciado.split("___").map((parte, i, partes) => (
              <span key={i}>
                {parte}
                {i < partes.length - 1 && (
                  <span
                    className={`mx-1 inline-block min-w-24 border-b-4 px-2 text-center ${
                      eleccion === null ? "border-borde text-transparent" : revision ? (revision.correcta ? "border-verde text-verde" : "border-naranja text-naranja") : "border-verde text-verde"
                    }`}
                  >
                    {eleccion === null ? "____" : p.opciones[eleccion]}
                  </span>
                )}
              </span>
            ))}
          </p>
        ) : (
          <h1 className="mt-3 text-2xl leading-snug md:text-[28px]">{p.enunciado}</h1>
        )}

        <div className="mt-8">
          {p.tipo === "vf" && (
            <div className="grid grid-cols-2 gap-4">
              {opciones.map((i) => (
                <Opcion key={i} texto={p.opciones[i]} elegida={eleccion === i} revision={revision} esCorrecta={i === p.correcta} grande onClick={() => !revision && setEleccion(i)} />
              ))}
            </div>
          )}

          {p.tipo === "opcion" && (
            <div className="space-y-3">
              {opciones.map((i, n) => (
                <Opcion key={i} numero={n + 1} texto={p.opciones[i]} elegida={eleccion === i} revision={revision} esCorrecta={i === p.correcta} onClick={() => !revision && setEleccion(i)} />
              ))}
            </div>
          )}

          {p.tipo === "completar" && (
            <div className="flex flex-wrap justify-center gap-3">
              {opciones.map((i) => (
                <button
                  key={i}
                  disabled={!!revision}
                  onClick={() => setEleccion(eleccion === i ? null : i)}
                  className={`boton-relieve rounded-2xl border px-5 py-3 text-lg font-bold ${eleccion === i ? "border-borde bg-gris text-gris-oscuro" : "border-borde bg-white"}`}
                  style={{ ["--sombra" as string]: "var(--color-borde)" }}
                >
                  {p.opciones[i]}
                </button>
              ))}
            </div>
          )}

          {p.tipo === "ordenar" && (
            <div>
              <ol className="min-h-40 space-y-2 rounded-2xl border border-dashed border-borde p-3">
                {orden.length === 0 && <li className="py-12 text-center text-sm text-gris-oscuro">Toca los pasos en el orden correcto</li>}
                {orden.map((i, n) => (
                  <li key={i}>
                    <button
                      disabled={!!revision}
                      onClick={() => setOrden(orden.filter((x) => x !== i))}
                      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left font-bold ${
                        revision ? (i === n ? "border-verde bg-verde-suave" : "border-naranja bg-naranja-suave") : "border-verde/40 bg-verde-suave"
                      }`}
                    >
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-verde text-sm text-white">{n + 1}</span>
                      {p.opciones[i]}
                    </button>
                  </li>
                ))}
              </ol>
              <div className="mt-4 space-y-2">
                {opciones
                  .filter((i) => !orden.includes(i))
                  .map((i) => (
                    <button
                      key={i}
                      disabled={!!revision}
                      onClick={() => setOrden([...orden, i])}
                      className="boton-relieve w-full rounded-2xl border border-borde bg-white px-4 py-3 text-left font-bold"
                      style={{ ["--sombra" as string]: "var(--color-borde)" }}
                    >
                      {p.opciones[i]}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Barra de abajo: comprobar o resultado */}
      <footer className={`border-t ${revision ? (revision.correcta ? "border-transparent bg-verde-suave" : "border-transparent bg-naranja-suave") : "border-gris bg-white"}`}>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-5 py-5 md:flex-row md:items-center">
          {revision ? (
            <div className="aparecer min-w-0 flex-1" role="status">
              <p className={`flex items-center gap-2 font-titulo text-2xl font-bold ${revision.correcta ? "text-verde-oscuro" : "text-naranja-oscuro"}`}>
                {revision.correcta ? <CircleCheck size={30} /> : <CircleX size={30} />}
                {revision.correcta ? "¡Correcto!" : "Respuesta correcta:"}
              </p>
              {!revision.correcta && <p className="mt-1 font-bold text-naranja-oscuro">{respuestaCorrecta(p)}</p>}
              {p.explicacion && <p className={`mt-2 text-[15px] ${revision.correcta ? "text-verde-oscuro" : "text-naranja-oscuro"}`}>{p.explicacion}</p>}
              {p.fuente && <p className="mt-1 text-xs font-bold text-texto-suave">📖 {p.fuente}</p>}
            </div>
          ) : (
            <div className="hidden flex-1 md:block" />
          )}
          {revision ? (
            <Boton relieve tamano="grande" variante={revision.correcta ? "primario" : "peligro"} onClick={continuar} className="md:w-48">
              Continuar
            </Boton>
          ) : (
            <Boton relieve tamano="grande" onClick={comprobar} disabled={!lista} className="md:w-48">
              Comprobar
            </Boton>
          )}
        </div>
      </footer>

      <Confirmar
        abierto={salir}
        titulo="¿Salir de la lección?"
        texto="Si sales ahora se pierde el avance de esta lección."
        accion="Salir"
        onConfirmar={() => router.push("/app")}
        onCerrar={() => setSalir(false)}
      />
    </div>
  );
}

function Opcion({
  texto,
  numero,
  elegida,
  revision,
  esCorrecta,
  grande,
  onClick,
}: {
  texto: string;
  numero?: number;
  elegida: boolean;
  revision: Revision;
  esCorrecta: boolean;
  grande?: boolean;
  onClick: () => void;
}) {
  let estilo = "border-borde bg-white";
  let sombra = "var(--color-borde)";
  if (revision && esCorrecta) {
    estilo = "border-verde bg-verde-suave text-verde-oscuro";
    sombra = "var(--color-verde)";
  } else if (revision && elegida) {
    estilo = "border-naranja bg-naranja-suave text-naranja-oscuro";
    sombra = "var(--color-naranja)";
  } else if (elegida) {
    estilo = "border-verde bg-verde-suave text-verde-oscuro";
    sombra = "var(--color-verde)";
  }
  return (
    <button
      onClick={onClick}
      disabled={!!revision}
      aria-pressed={elegida}
      className={`boton-relieve flex w-full items-center gap-3 rounded-2xl border px-4 text-left font-bold ${grande ? "h-28 justify-center text-xl" : "min-h-14 py-3 text-[17px]"} ${estilo}`}
      style={{ ["--sombra" as string]: sombra }}
    >
      {numero && <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-current/30 text-sm opacity-70">{numero}</span>}
      {texto}
    </button>
  );
}

function Final({ fin, sesion, onSeguir }: { fin: FinLeccion; sesion: EstadoSesion; onSeguir: () => void }) {
  const meta = fin.progreso.xpHoy >= fin.progreso.metaDiaria;
  return (
    <div className="flex min-h-screen flex-1 flex-col items-center justify-center bg-white px-5 py-10 text-center">
      <div className={`rebote mb-6 flex size-28 items-center justify-center rounded-full text-white ${fin.temaCompleto ? "bg-dorado" : "bg-verde"}`} style={{ boxShadow: `0 8px 0 ${fin.temaCompleto ? "var(--color-dorado-oscuro)" : "var(--color-verde-oscuro)"}` }}>
        {fin.temaCompleto ? <Award size={60} /> : <CircleCheck size={60} />}
      </div>
      <h1 className="text-3xl text-verde">{fin.temaCompleto ? "¡Tema completado!" : "¡Lección completada!"}</h1>
      <p className="mt-2 text-texto-suave">
        {fin.temaCompleto ? `Ganaste el certificado de ${fin.tema}.` : sesion.falladas.length === 0 ? "Sin un solo error. ¡Excelente!" : "Las preguntas falladas ya las respondiste bien."}
      </p>
      <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-3">
        <Resultado icono={<Star size={22} fill="currentColor" />} valor={`+${fin.xp}`} etiqueta="XP" color="border-dorado text-dorado" />
        <Resultado icono={<Target size={22} />} valor={`${precision(sesion)} %`} etiqueta="Precisión" color="border-verde text-verde" />
        <Resultado icono={<Flame size={22} fill="currentColor" />} valor={`${fin.progreso.racha}`} etiqueta={fin.progreso.racha === 1 ? "día de racha" : "días de racha"} color="border-naranja text-naranja" />
      </div>
      <div className="mt-6 w-full max-w-md rounded-2xl border border-borde p-4 text-left">
        <div className="mb-2 flex justify-between text-sm font-bold">
          <span>{meta ? "¡Meta del día cumplida!" : "Meta del día"}</span>
          <span>
            {Math.min(fin.progreso.xpHoy, fin.progreso.metaDiaria)}/{fin.progreso.metaDiaria} XP
          </span>
        </div>
        <Barra valor={(fin.progreso.xpHoy / fin.progreso.metaDiaria) * 100} color={meta ? "bg-verde" : "bg-dorado"} />
      </div>
      <Boton relieve tamano="grande" className="mt-10 w-full max-w-md" onClick={onSeguir} autoFocus>
        Continuar
      </Boton>
    </div>
  );
}

function Resultado({ icono, valor, etiqueta, color }: { icono: React.ReactNode; valor: string; etiqueta: string; color: string }) {
  return (
    <div className={`rounded-2xl border p-3 ${color}`}>
      <div className="flex items-center justify-center gap-1 font-titulo text-2xl font-bold">
        {icono} {valor}
      </div>
      <p className="mt-1 text-xs font-bold text-texto-suave">{etiqueta}</p>
    </div>
  );
}
