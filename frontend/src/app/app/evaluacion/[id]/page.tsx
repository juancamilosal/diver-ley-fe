"use client";

import { ArrowLeft, ArrowRight, Timer } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Aviso, Boton, Cargando, Confirmar } from "@/components/ui";
import { api, type IntentoEnCurso } from "@/lib/api";

const claveGuardado = (intento: string) => `diverley:intento:${intento}`;

export default function PresentarEvaluacion() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [intento, setIntento] = useState<IntentoEnCurso | null>(null);
  const [error, setError] = useState("");
  const [respuestas, setRespuestas] = useState<Record<string, number>>({});
  const [indice, setIndice] = useState(0);
  const [restante, setRestante] = useState<number | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const desfase = useRef(0);
  const enviado = useRef(false);

  // Empieza el intento o retoma el que está en curso (el servidor decide).
  useEffect(() => {
    api<IntentoEnCurso>(`/app/evaluaciones/${id}/iniciar`, { metodo: "POST" })
      .then((i) => {
        desfase.current = new Date(i.ahora).getTime() - Date.now();
        const guardadas = localStorage.getItem(claveGuardado(i.intentoId));
        if (guardadas) setRespuestas(JSON.parse(guardadas));
        setIntento(i);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const enviar = useCallback(async () => {
    if (!intento || enviado.current) return;
    enviado.current = true;
    setEnviando(true);
    try {
      await api(`/app/intentos/${intento.intentoId}/enviar`, { cuerpo: { respuestas } });
      localStorage.removeItem(claveGuardado(intento.intentoId));
      router.replace(`/app/intentos/${intento.intentoId}`);
    } catch (e) {
      enviado.current = false;
      setEnviando(false);
      setError((e as Error).message);
    }
  }, [intento, respuestas, router]);

  // Cronómetro con la hora del servidor; al llegar a cero se envía solo.
  useEffect(() => {
    if (!intento) return;
    const vence = new Date(intento.vence).getTime();
    const tic = () => {
      const r = Math.max(0, Math.round((vence - (Date.now() + desfase.current)) / 1000));
      setRestante(r);
      if (r === 0) enviar();
    };
    tic();
    const t = setInterval(tic, 1000);
    return () => clearInterval(t);
  }, [intento, enviar]);

  const elegir = (preguntaId: string, opcion: number) => {
    const nuevas = { ...respuestas, [preguntaId]: opcion };
    setRespuestas(nuevas);
    if (intento) localStorage.setItem(claveGuardado(intento.intentoId), JSON.stringify(nuevas));
  };

  if (error)
    return (
      <div className="mx-auto w-full max-w-xl space-y-4 p-6">
        <Aviso>{error}</Aviso>
        <Boton variante="secundario" onClick={() => router.push("/app/evaluaciones")}>
          Volver a evaluaciones
        </Boton>
      </div>
    );
  if (!intento || restante === null) return <Cargando texto="Preparando la evaluación…" />;

  const p = intento.preguntas[indice];
  const total = intento.preguntas.length;
  const respondidas = intento.preguntas.filter((q) => respuestas[q.id] !== undefined).length;
  const min = Math.floor(restante / 60);
  const seg = String(restante % 60).padStart(2, "0");
  const poco = restante <= 60;

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-white">
      <header className="border-b-2 border-gris">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="truncate font-titulo font-bold">{intento.evaluacion.titulo}</p>
            <p className="text-xs text-texto-suave">
              {respondidas} de {total} respondidas
            </p>
          </div>
          <span
            className={`flex items-center gap-1.5 rounded-2xl px-3 py-1.5 font-titulo text-xl font-bold tabular-nums ${poco ? "animate-pulse bg-naranja-suave text-naranja-oscuro" : "bg-gris text-navy"}`}
            role="timer"
            aria-label={`Quedan ${min} minutos y ${seg} segundos`}
          >
            <Timer size={20} /> {min}:{seg}
          </span>
        </div>
        {/* Mapa de preguntas */}
        <nav className="mx-auto flex w-full max-w-3xl gap-1.5 overflow-x-auto px-4 pb-3" aria-label="Preguntas">
          {intento.preguntas.map((q, i) => (
            <button
              key={q.id}
              onClick={() => setIndice(i)}
              aria-label={`Pregunta ${i + 1}${respuestas[q.id] !== undefined ? ", respondida" : ""}`}
              aria-current={i === indice}
              className={`size-8 shrink-0 rounded-lg text-sm font-bold transition ${
                i === indice ? "bg-navy text-white" : respuestas[q.id] !== undefined ? "bg-verde-suave text-verde-oscuro" : "bg-gris text-texto-suave"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </nav>
      </header>

      <main key={p.id} className="aparecer mx-auto w-full max-w-2xl flex-1 px-5 py-8">
        <p className="text-xs font-extrabold tracking-[0.12em] text-verde uppercase">
          Pregunta {indice + 1} de {total}
          {p.tema && ` · ${p.tema}`}
        </p>
        <h1 className="mt-3 text-2xl leading-snug">{p.enunciado}</h1>
        <div className="mt-8 space-y-3">
          {p.opciones.map((o, i) => {
            const elegida = respuestas[p.id] === i;
            return (
              <button
                key={i}
                onClick={() => elegir(p.id, i)}
                aria-pressed={elegida}
                className={`boton-relieve flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-[17px] font-bold ${elegida ? "border-navy bg-navy text-white" : "border-borde bg-white"}`}
                style={{ ["--sombra" as string]: elegida ? "#0b1426" : "var(--color-borde)" }}
              >
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-2 text-sm ${elegida ? "border-white/40" : "border-borde text-texto-suave"}`}>{String.fromCharCode(65 + i)}</span>
                {o}
              </button>
            );
          })}
        </div>
      </main>

      <footer className="border-t-2 border-gris">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-5 py-4">
          <Boton variante="secundario" onClick={() => setIndice(indice - 1)} disabled={indice === 0}>
            <ArrowLeft size={18} /> <span className="hidden sm:inline">Anterior</span>
          </Boton>
          {indice < total - 1 ? (
            <Boton onClick={() => setIndice(indice + 1)}>
              <span className="hidden sm:inline">Siguiente</span> <ArrowRight size={18} />
            </Boton>
          ) : (
            <Boton variante="navy" onClick={() => setConfirmar(true)} cargando={enviando}>
              Enviar
            </Boton>
          )}
        </div>
      </footer>

      <Confirmar
        abierto={confirmar}
        titulo="¿Enviar la evaluación?"
        texto={respondidas < total ? `Te faltan ${total - respondidas} preguntas por responder; cuentan como falladas.` : "Ya respondiste todas las preguntas. Después de enviar no puedes cambiar las respuestas."}
        accion="Enviar"
        variante="navy"
        cargando={enviando}
        onConfirmar={enviar}
        onCerrar={() => setConfirmar(false)}
      />
    </div>
  );
}
