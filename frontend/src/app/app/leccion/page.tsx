"use client";

import { Award, CircleCheck, CircleX, Flame, Star, Target, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Aviso, Barra, Boton, Cargando, Confirmar, Mascota } from "@/components/ui";
import { api, type ErrorAPI, type FinLeccion, type LeccionJuego } from "@/lib/api";
import { guardarPendiente } from "@/lib/pendientes";
import { useParametro } from "@/lib/useParametro";
import { Respondedor } from "@/components/Respondedor";
import { completa, infoTipo, respuestaCorrecta, respuestaVacia, type Respuesta } from "@/lib/preguntas";
import { actual, avance, nuevaSesion, precision, responder, siguiente, terminada, type EstadoSesion } from "@/lib/sesionLeccion";

type Revision = { correcta: boolean } | null;

export default function PantallaLeccion() {
  // El id va en la dirección (?id=…): así la página es una sola y abre sin conexión.
  const id = useParametro("id");
  const router = useRouter();
  const [leccion, setLeccion] = useState<LeccionJuego | null>(null);
  const [error, setError] = useState("");
  const [sesion, setSesion] = useState<EstadoSesion | null>(null);
  const [respuesta, setRespuesta] = useState<Respuesta>([]);
  const [revision, setRevision] = useState<Revision>(null);
  const [fin, setFin] = useState<FinLeccion | null>(null);
  const [salir, setSalir] = useState(false);
  const [guardadaAqui, setGuardadaAqui] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<LeccionJuego>(`/app/lecciones/${id}`)
      .then((l) => {
        const s = nuevaSesion(l.preguntas);
        setLeccion(l);
        setSesion(s);
        if (!terminada(s)) setRespuesta(respuestaVacia(actual(s)));
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const pregunta = sesion && !terminada(sesion) ? actual(sesion) : null;
  const lista = !!pregunta && completa(pregunta, respuesta);

  const comprobar = useCallback(() => {
    if (!sesion || !pregunta || revision || !lista) return;
    const res = responder(sesion, respuesta);
    setSesion(res.estado);
    setRevision({ correcta: res.correcta });
  }, [sesion, pregunta, revision, lista, respuesta]);

  const continuar = useCallback(async () => {
    if (!sesion || !revision || !id) return;
    const s = siguiente(sesion);
    setSesion(s);
    setRevision(null);
    setRespuesta(terminada(s) ? [] : respuestaVacia(actual(s)));
    if (terminada(s)) {
      try {
        setFin(await api<FinLeccion>(`/app/lecciones/${id}/completar`, { cuerpo: { aciertosPrimeraVez: s.aciertosPrimeraVez } }));
      } catch (e) {
        // Sin conexión: queda guardada en el celular y se envía después.
        if ((e as ErrorAPI).estado === 0) {
          guardarPendiente({ leccionId: id, aciertosPrimeraVez: s.aciertosPrimeraVez });
          setGuardadaAqui(true);
        } else setError((e as Error).message);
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
      // Los números eligen (o marcan, en selección múltiple) la opción.
      const n = Number(e.key) - 1;
      // Verdadero o falso no trae opciones escritas: siempre son dos.
      const cuantas = pregunta?.tipo === "vf" ? 2 : (pregunta?.opciones.length ?? 0);
      if (revision || !pregunta || !(n >= 0 && n < cuantas)) return;
      if (pregunta.tipo === "opcion" || pregunta.tipo === "vf") setRespuesta([n]);
      if (pregunta.tipo === "multiple") setRespuesta((r) => (r.includes(n) ? r.filter((v) => v !== n) : [...r, n]));
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [revision, continuar, comprobar, pregunta]);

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
  if (terminada(sesion) && guardadaAqui) return <FinalSinConexion sesion={sesion} onSeguir={() => router.push("/app")} />;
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
        <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-verde uppercase">{infoTipo(p.tipo).instruccion}</p>
        <Respondedor pregunta={p} valor={respuesta} onCambio={setRespuesta} clave={p} revisada={!!revision} />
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

function FinalSinConexion({ sesion, onSeguir }: { sesion: EstadoSesion; onSeguir: () => void }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col items-center justify-center bg-white px-5 py-10 text-center">
      <div className="rebote relative mb-5">
        <span className="absolute inset-x-0 bottom-0 mx-auto size-40 rounded-full bg-verde-suave" />
        <Mascota pose="celebra" alto={190} className="relative" />
      </div>
      <h1 className="text-3xl text-verde">¡Lección completada!</h1>
      <p className="mt-2 max-w-sm text-texto-suave">
        Acertaste el {precision(sesion)} % a la primera. No hay conexión: tu avance quedó guardado en este celular y se enviará solo cuando vuelva el internet.
      </p>
      <div className="mt-8 w-full max-w-md">
        <Boton relieve ancho tamano="grande" onClick={onSeguir}>
          Continuar
        </Boton>
      </div>
    </div>
  );
}

function Final({ fin, sesion, onSeguir }: { fin: FinLeccion; sesion: EstadoSesion; onSeguir: () => void }) {
  const meta = fin.progreso.xpHoy >= fin.progreso.metaDiaria;
  return (
    <div className="flex min-h-screen flex-1 flex-col items-center justify-center bg-white px-5 py-10 text-center">
      <div className="rebote relative mb-5">
        <span className={`absolute inset-x-0 bottom-0 mx-auto size-40 rounded-full ${fin.temaCompleto ? "bg-casco-suave" : "bg-verde-suave"}`} />
        <Mascota pose={fin.temaCompleto ? "escudo" : "celebra"} alto={190} className="relative" />
        <span className={`absolute -right-4 bottom-2 flex size-12 items-center justify-center rounded-full border-4 border-white text-white ${fin.temaCompleto ? "bg-dorado" : "bg-verde"}`}>
          {fin.temaCompleto ? <Award size={24} /> : <CircleCheck size={24} />}
        </span>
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
