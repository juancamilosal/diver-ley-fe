"use client";

import { BarChart3, CalendarClock, ClipboardCheck, Download, Pencil, Plus, Timer, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Aviso, Boton, BotonLink, Cargando, Confirmar, Insignia, Tarjeta, Vacio } from "@/components/ui";
import { api, type Evaluacion } from "@/lib/api";
import { fechaCorta } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

export default function Evaluaciones() {
  const { datos, error, recargar } = useDatos<{ evaluaciones: Evaluacion[] }>("/admin/evaluaciones");
  const [borrando, setBorrando] = useState<Evaluacion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [importando, setImportando] = useState(false);
  const router = useRouter();
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;

  const eliminar = async () => {
    if (!borrando) return;
    setOcupado(true);
    try {
      await api(`/admin/evaluaciones/${borrando.id}`, { metodo: "DELETE" });
      setBorrando(null);
      recargar();
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  const importar = async () => {
    setImportando(true);
    try {
      const e = await api<Evaluacion>("/admin/evaluaciones/importar-ejemplo", { metodo: "POST" });
      router.push(`/admin/evaluaciones/${e.id}`);
    } catch (e) {
      setAviso((e as Error).message);
      setImportando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">Evaluaciones</h1>
          <p className="mt-1 max-w-2xl text-texto-suave">
            Como un simulacro de auditoría: sin pistas, con tiempo y puntaje mínimo. Las preguntas y opciones se revuelven en cada
            intento.
          </p>
        </div>
        <div className="flex gap-3">
          <Boton variante="secundario" onClick={importar} cargando={importando}>
            <Download size={18} /> Simulacro de ejemplo
          </Boton>
          <BotonLink href="/admin/evaluaciones/nueva">
            <Plus size={20} strokeWidth={3} /> Nueva evaluación
          </BotonLink>
        </div>
      </div>
      {aviso && <Aviso>{aviso}</Aviso>}

      {datos.evaluaciones.length === 0 ? (
        <Vacio
          icono={<ClipboardCheck size={30} />}
          titulo="Crea tu primera evaluación"
          texto="Mide qué tan preparado está tu equipo. Puedes empezar con las preguntas del simulacro de auditoría de ejemplo."
          accion={
            <div className="flex flex-wrap justify-center gap-3">
              <Boton variante="secundario" onClick={importar} cargando={importando}>
                Usar el simulacro de ejemplo
              </Boton>
              <BotonLink href="/admin/evaluaciones/nueva">Nueva evaluación</BotonLink>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {datos.evaluaciones.map((e) => {
            const tasa = e.presentaron ? Math.round((e.aprobaron / e.presentaron) * 100) : null;
            return (
              <Tarjeta key={e.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg">{e.titulo}</h2>
                      {e.publicada ? <Insignia color="bg-verde-suave text-verde-oscuro">Publicada</Insignia> : <Insignia>Borrador</Insignia>}
                    </div>
                    {e.tema && <p className="text-sm text-texto-suave">Tema: {e.tema}</p>}
                  </div>
                  <Link href={`/admin/evaluaciones/${e.id}`} className="rounded-xl p-2 text-gris-oscuro hover:bg-gris" aria-label="Editar" title="Editar">
                    <Pencil size={18} />
                  </Link>
                  <button onClick={() => setBorrando(e)} className="rounded-xl p-2 text-gris-oscuro hover:bg-gris hover:text-naranja-oscuro" aria-label="Eliminar" title="Eliminar">
                    <Trash2 size={18} />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-texto-suave">
                  <span className="flex items-center gap-1">
                    <ClipboardCheck size={15} /> {e.totalPreguntas} preguntas
                  </span>
                  <span className="flex items-center gap-1">
                    <Timer size={15} /> {e.duracionMin} min
                  </span>
                  <span>Mínimo {e.puntajeMinimo} %</span>
                  <span>
                    {e.intentosMax} {e.intentosMax === 1 ? "intento" : "intentos"}
                  </span>
                  {e.fechaLimite && (
                    <span className="flex items-center gap-1">
                      <CalendarClock size={15} /> Hasta el {fechaCorta(e.fechaLimite)}
                    </span>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-crema p-3 text-center">
                  <div>
                    <p className="font-titulo text-xl font-bold">{e.presentaron}</p>
                    <p className="text-xs text-texto-suave">presentaron</p>
                  </div>
                  <div>
                    <p className="font-titulo text-xl font-bold">{tasa === null ? "—" : `${tasa} %`}</p>
                    <p className="text-xs text-texto-suave">aprobaron</p>
                  </div>
                  <div>
                    <p className="font-titulo text-xl font-bold">{e.promedio === null ? "—" : `${e.promedio} %`}</p>
                    <p className="text-xs text-texto-suave">promedio</p>
                  </div>
                </div>
                <Link href={`/admin/evaluaciones/${e.id}/resultados`} className="mt-4 flex items-center justify-center gap-2 text-sm font-extrabold text-verde uppercase hover:underline">
                  <BarChart3 size={17} /> Ver resultados
                </Link>
              </Tarjeta>
            );
          })}
        </div>
      )}

      <Confirmar
        abierto={borrando !== null}
        titulo="Eliminar evaluación"
        texto={
          <>
            Se elimina <b>{borrando?.titulo}</b> con todos los intentos y calificaciones de tus colaboradores. Para que deje de
            aparecer sin perder los resultados, déjala como borrador.
          </>
        }
        accion="Eliminar"
        cargando={ocupado}
        onConfirmar={eliminar}
        onCerrar={() => setBorrando(null)}
      />
    </div>
  );
}
