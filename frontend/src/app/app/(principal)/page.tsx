"use client";

import { Award, BookOpen, Building2, Check, Clock, Gavel, Lock, Play, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useProgreso } from "@/components/Progreso";
import { useUsuario } from "@/components/Sesion";
import { Boton, Cargando, Modal, Vacio } from "@/components/ui";
import { type EstadoLeccion, type TemaRuta } from "@/lib/api";

// El camino va y viene como en la app móvil.
const vaivenes = [0, 0.45, 0.7, 0.45, 0, -0.45, -0.7, -0.45];
const AMPLITUD = 100;

type LeccionRuta = TemaRuta["lecciones"][number];

export default function Aprender() {
  const { usuario } = useUsuario();
  const { ruta } = useProgreso();
  const router = useRouter();
  const [elegida, setElegida] = useState<{ leccion: LeccionRuta; tema: TemaRuta } | null>(null);
  const [guia, setGuia] = useState<TemaRuta | null>(null);
  const [aviso, setAviso] = useState("");
  const actualRef = useRef<HTMLDivElement>(null);
  const yaBajo = useRef(false);

  useEffect(() => {
    if (ruta && actualRef.current && !yaBajo.current) {
      yaBajo.current = true;
      actualRef.current.scrollIntoView({ block: "center" });
    }
  }, [ruta]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 2500);
    return () => clearTimeout(t);
  }, [aviso]);

  if (!ruta) return <Cargando />;
  if (ruta.temas.length === 0)
    return (
      <Vacio
        icono={<BookOpen size={30} />}
        titulo="Todavía no hay temas"
        texto={`El administrador de ${usuario.empresa.razonSocial} aún no ha publicado temas para estudiar. Vuelve pronto.`}
      />
    );

  return (
    <div className="mx-auto max-w-xl space-y-10">
      {ruta.temas.map((tema, n) => {
        const procedimiento = tema.tipo === "procedimiento";
        return (
          <section key={tema.id}>
            {/* Encabezado del tema */}
            <div className={`flex items-center gap-4 rounded-[20px] p-5 text-white ${procedimiento ? "bg-navy" : "bg-verde"}`} style={{ boxShadow: `0 4px 0 ${procedimiento ? "#0b1426" : "var(--color-verde-oscuro)"}` }}>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-extrabold tracking-[0.12em] uppercase ${procedimiento ? "text-menta" : "text-white/75"}`}>
                  Tema {n + 1} · {tema.norma}
                </p>
                <h2 className="mt-0.5 text-xl text-white">{tema.titulo}</h2>
                {procedimiento && (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-navy-claro px-2.5 py-1 text-xs font-bold text-menta">
                    <Building2 size={13} /> Procedimiento de {usuario.empresa.razonSocial}
                  </span>
                )}
              </div>
              <button onClick={() => setGuia(tema)} className="flex shrink-0 items-center gap-2 rounded-2xl border-2 border-white/40 px-3 py-2 text-sm font-extrabold uppercase hover:bg-white/10" aria-label={`Guía de ${tema.titulo}`}>
                <BookOpen size={20} /> <span className="hidden sm:inline">Guía</span>
              </button>
            </div>

            {/* Camino */}
            <div className="mt-8 flex flex-col items-center gap-5">
              {tema.lecciones.map((l, i) => (
                <div
                  key={l.id}
                  ref={l.estado === "actual" ? actualRef : undefined}
                  style={{ transform: `translateX(${vaivenes[i % vaivenes.length] * AMPLITUD}px)` }}
                >
                  <Nodo
                    leccion={l}
                    numero={i + 1}
                    onClick={() => (l.estado === "bloqueada" ? setAviso("Completa las lecciones anteriores para desbloquear esta.") : setElegida({ leccion: l, tema }))}
                  />
                </div>
              ))}
              <div style={{ transform: `translateX(${vaivenes[tema.lecciones.length % vaivenes.length] * AMPLITUD}px)` }} className="flex flex-col items-center">
                <div
                  className={`flex size-20 items-center justify-center rounded-full ${tema.completo ? "bg-dorado text-white" : "bg-gris text-gris-oscuro"}`}
                  style={{ boxShadow: `0 6px 0 ${tema.completo ? "var(--color-dorado-oscuro)" : "var(--color-borde)"}` }}
                  title={tema.completo ? "Certificado obtenido" : "Completa el tema para obtener el certificado"}
                >
                  <Award size={38} />
                </div>
                <p className={`mt-3 text-sm font-bold ${tema.completo ? "text-texto" : "text-gris-oscuro"}`}>{tema.completo ? "Certificado obtenido" : "Certificado"}</p>
              </div>
            </div>
          </section>
        );
      })}

      {aviso && (
        <div role="status" className="aparecer fixed inset-x-0 bottom-24 z-40 mx-auto w-fit max-w-[90vw] rounded-2xl bg-navy px-5 py-3 text-sm font-bold text-white shadow-lg md:bottom-8">
          {aviso}
        </div>
      )}

      <Modal abierto={elegida !== null} onCerrar={() => setElegida(null)} titulo={elegida?.leccion.titulo ?? ""} ancho="max-w-md">
        {elegida && (
          <div>
            <p className="text-sm font-bold text-verde">{elegida.tema.titulo}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
              <Dato icono={<BookOpen size={20} />} texto={`${elegida.leccion.preguntas} preguntas`} />
              <Dato icono={<Clock size={20} />} texto={`${elegida.leccion.minutos} min`} />
              <Dato icono={<Star size={20} fill="currentColor" />} texto="Hasta 20 XP" color="text-dorado" />
            </div>
            <p className="mt-4 text-sm text-texto-suave">
              {elegida.leccion.estado === "completada"
                ? "Ya la completaste. Repasarla también suma XP y cuenta para tu racha."
                : "Las preguntas que falles vuelven al final hasta que las respondas bien."}
            </p>
            <Boton ancho tamano="grande" className="mt-6" onClick={() => router.push(`/app/leccion/${elegida.leccion.id}`)}>
              {elegida.leccion.estado === "completada" ? "Repasar" : "Empezar"}
            </Boton>
          </div>
        )}
      </Modal>

      <Modal abierto={guia !== null} onCerrar={() => setGuia(null)} titulo={guia?.titulo ?? ""}>
        {guia && (
          <div className="space-y-4">
            <p className="text-[15px] leading-relaxed">{guia.descripcion || "Sin descripción."}</p>
            <div className="flex items-center gap-3 rounded-2xl bg-crema p-4">
              {guia.tipo === "procedimiento" ? <Building2 className="text-navy" /> : <Gavel className="text-verde" />}
              <div>
                <p className="text-xs font-bold text-texto-suave uppercase">{guia.tipo === "procedimiento" ? "Documento de la empresa" : "Norma"}</p>
                <p className="font-bold">{guia.norma || "—"}</p>
              </div>
            </div>
            <p className="text-sm text-texto-suave">
              {guia.lecciones.length} lecciones · {guia.lecciones.reduce((n, l) => n + l.preguntas, 0)} preguntas
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}

const estilosNodo: Record<EstadoLeccion, { fondo: string; sombra: string; texto: string }> = {
  completada: { fondo: "bg-verde", sombra: "var(--color-verde-oscuro)", texto: "text-white" },
  actual: { fondo: "bg-verde", sombra: "var(--color-verde-oscuro)", texto: "text-white" },
  disponible: { fondo: "bg-white border-2 border-borde", sombra: "var(--color-borde)", texto: "text-verde" },
  bloqueada: { fondo: "bg-gris", sombra: "var(--color-borde)", texto: "text-gris-oscuro" },
};

function Nodo({ leccion, numero, onClick }: { leccion: LeccionRuta; numero: number; onClick: () => void }) {
  const e = estilosNodo[leccion.estado];
  const Icono = leccion.estado === "completada" ? Check : leccion.estado === "bloqueada" ? Lock : Play;
  return (
    <div className="flex flex-col items-center">
      {leccion.estado === "actual" && (
        <span className="relative mb-3 animate-bounce rounded-xl border-2 border-borde bg-white px-3 py-1.5 font-titulo text-sm font-bold tracking-wide text-verde uppercase">
          Empezar
          <span className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-borde bg-white" />
        </span>
      )}
      <button
        onClick={onClick}
        aria-label={`Lección ${numero}: ${leccion.titulo} (${leccion.estado})`}
        className={`boton-relieve relative flex size-[72px] items-center justify-center rounded-full ${e.fondo} ${e.texto} ${leccion.estado === "actual" ? "ring-8 ring-verde/20" : ""}`}
        style={{ ["--sombra" as string]: e.sombra, boxShadow: `0 6px 0 ${e.sombra}` }}
      >
        <Icono size={34} strokeWidth={leccion.estado === "completada" ? 3.5 : 2.5} fill={Icono === Play ? "currentColor" : "none"} />
      </button>
      <p className={`mt-3 max-w-40 text-center text-sm font-bold ${leccion.estado === "bloqueada" ? "text-gris-oscuro" : "text-texto"}`}>{leccion.titulo}</p>
    </div>
  );
}

function Dato({ icono, texto, color = "text-texto-suave" }: { icono: React.ReactNode; texto: string; color?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl bg-crema p-3">
      <span className={color}>{icono}</span>
      <span className="font-bold">{texto}</span>
    </div>
  );
}
