"use client";

import { Award, BookOpen, Building2, Check, Clock, Gavel, Lock, Play, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useProgreso } from "@/components/Progreso";
import { useUsuario } from "@/components/Sesion";
import { InvitacionInstalar } from "@/components/Instalar";
import { Boton, Cargando, Mascota, Modal, Vacio } from "@/components/ui";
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
      // En pantallas grandes baja sola a la lección que sigue; en el celular
      // se queda en el saludo, que tiene el botón para ir a ella.
      if (window.matchMedia("(min-width: 1024px)").matches) actualRef.current.scrollIntoView({ block: "center" });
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

  const siguiente = ruta.temas.flatMap((t) => t.lecciones).find((l) => l.estado === "actual");
  const metaCumplida = ruta.progreso.xpHoy >= ruta.progreso.metaDiaria;

  return (
    <div className="mx-auto max-w-xl space-y-10">
      {/* Saludo y meta del día (en pantallas grandes va en la columna derecha) */}
      <div className="space-y-3 lg:hidden">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-navy-claro pt-5 pr-32 pb-5 pl-5 text-white shadow-elevada">
          <div className="absolute -top-16 -right-10 size-48 rounded-full bg-verde-vivo/30 blur-3xl" />
          <Mascota pose="saludo" alto={150} className="absolute right-3 -bottom-3" />
          <p className="relative text-sm text-white/70">{usuario.empresa.razonSocial}</p>
          <h1 className="relative mt-0.5 text-2xl leading-tight text-white">¡Hola, {usuario.nombre.split(" ")[0]}!</h1>
          <div className="relative mt-4">
            <div className="mb-1.5 flex items-baseline justify-between text-xs">
              <span className="font-semibold text-white/85">{metaCumplida ? "¡Meta del día cumplida!" : "Meta del día"}</span>
              <span className="font-titulo font-bold">
                {Math.min(ruta.progreso.xpHoy, ruta.progreso.metaDiaria)}/{ruta.progreso.metaDiaria} XP
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
              <div className={`llenar h-full rounded-full ${metaCumplida ? "bg-menta" : "bg-casco"}`} style={{ width: `${Math.min(100, (ruta.progreso.xpHoy / ruta.progreso.metaDiaria) * 100)}%` }} />
            </div>
          </div>
          {siguiente && (
            <button
              type="button"
              onClick={() => actualRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })}
              className="relative mt-4 inline-flex h-10 max-w-full items-center gap-2 rounded-xl bg-white px-3.5 text-sm font-bold text-navy shadow-sm"
            >
              <Play size={15} fill="currentColor" className="shrink-0 text-verde" />
              <span className="truncate">{siguiente.titulo}</span>
            </button>
          )}
        </div>
        <InvitacionInstalar />
      </div>
      {ruta.temas.map((tema, n) => {
        const procedimiento = tema.tipo === "procedimiento";
        return (
          <section key={tema.id}>
            {/* Encabezado del tema */}
            <div className={`flex items-center gap-4 rounded-2xl p-5 text-white ${procedimiento ? "bg-navy" : "bg-verde"}`} style={{ boxShadow: `0 4px 0 ${procedimiento ? "#0b1426" : "var(--color-verde-oscuro)"}` }}>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-semibold tracking-[0.12em] uppercase ${procedimiento ? "text-menta" : "text-white/75"}`}>
                  Tema {n + 1} · {tema.norma}
                </p>
                <h2 className="mt-0.5 text-xl text-white">{tema.titulo}</h2>
                {procedimiento && (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-navy-claro px-2.5 py-1 text-xs font-bold text-menta">
                    <Building2 size={13} /> Procedimiento de {usuario.empresa.razonSocial}
                  </span>
                )}
              </div>
              <button onClick={() => setGuia(tema)} className="flex shrink-0 items-center gap-2 rounded-2xl border border-white/40 px-3 py-2 text-sm font-semibold uppercase hover:bg-white/10" aria-label={`Guía de ${tema.titulo}`}>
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
        <div role="status" className="aparecer fixed inset-x-0 bottom-28 z-40 mx-auto w-fit max-w-[90vw] rounded-2xl bg-navy px-5 py-3 text-sm font-bold text-white shadow-lg md:bottom-8">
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
            <Boton relieve ancho tamano="grande" className="mt-6" onClick={() => router.push(`/app/leccion?id=${elegida.leccion.id}`)}>
              {elegida.leccion.estado === "completada" ? "Repasar" : "Empezar"}
            </Boton>
          </div>
        )}
      </Modal>

      <Modal abierto={guia !== null} onCerrar={() => setGuia(null)} titulo={guia?.titulo ?? ""}>
        {guia && (
          <div className="space-y-4">
            <p className="text-[15px] leading-relaxed">{guia.descripcion || "Sin descripción."}</p>
            <div className="flex items-center gap-3 rounded-2xl bg-fondo p-4">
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
  disponible: { fondo: "bg-white border border-borde", sombra: "var(--color-borde)", texto: "text-verde" },
  bloqueada: { fondo: "bg-gris", sombra: "var(--color-borde)", texto: "text-gris-oscuro" },
};

function Nodo({ leccion, numero, onClick }: { leccion: LeccionRuta; numero: number; onClick: () => void }) {
  const e = estilosNodo[leccion.estado];
  const Icono = leccion.estado === "completada" ? Check : leccion.estado === "bloqueada" ? Lock : Play;
  return (
    <div className="flex flex-col items-center">
      {leccion.estado === "actual" && (
        <span className="relative mb-3 animate-bounce rounded-xl border border-borde bg-white px-3 py-1.5 font-titulo text-sm font-bold tracking-wide text-verde uppercase">
          Empezar
          <span className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-r border-b border-borde bg-white" />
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
    <div className="flex flex-col items-center gap-1 rounded-2xl bg-fondo p-3">
      <span className={color}>{icono}</span>
      <span className="font-bold">{texto}</span>
    </div>
  );
}
