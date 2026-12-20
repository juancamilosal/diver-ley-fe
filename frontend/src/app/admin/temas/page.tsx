"use client";

import { BookOpen, Download, FileText, Pencil, Plus, Scale, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Aviso, Boton, BotonLink, Cargando, Confirmar, Insignia, Tarjeta, Vacio } from "@/components/ui";
import { api, type Tema } from "@/lib/api";
import { useDatos } from "@/lib/useDatos";

export default function Temas() {
  const { datos, error, recargar, setDatos } = useDatos<{ temas: Tema[] }>("/admin/temas");
  const [importando, setImportando] = useState(false);
  const [preguntaImportar, setPreguntaImportar] = useState(false);
  const [borrando, setBorrando] = useState<Tema | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;

  const importar = async () => {
    setImportando(true);
    try {
      setDatos(await api<{ temas: Tema[] }>("/admin/temas/importar-ejemplo", { metodo: "POST" }));
      setAviso({ tipo: "exito", texto: "Se importaron 7 temas de ejemplo sin publicar. Revísalos y publícalos cuando estén listos." });
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    } finally {
      setImportando(false);
      setPreguntaImportar(false);
    }
  };

  const eliminar = async () => {
    if (!borrando) return;
    setOcupado(true);
    try {
      await api(`/admin/temas/${borrando.id}`, { metodo: "DELETE" });
      setBorrando(null);
      recargar();
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  };

  const publicar = async (t: Tema) => {
    try {
      await api(`/admin/temas/${t.id}`, { metodo: "PUT", cuerpo: { ...t, publicado: !t.publicado, lecciones: undefined } });
      recargar();
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">Temas de preparación</h1>
          <p className="mt-1 max-w-2xl text-texto-suave">
            Cada tema tiene lecciones cortas de preguntas. Tus colaboradores los recorren en orden, como una ruta. Solo ven los temas
            publicados de tu empresa.
          </p>
        </div>
        <div className="flex gap-3">
          <Boton variante="secundario" onClick={() => setPreguntaImportar(true)}>
            <Download size={18} /> Temas de ejemplo
          </Boton>
          <BotonLink href="/admin/temas/nuevo">
            <Plus size={20} strokeWidth={3} /> Nuevo tema
          </BotonLink>
        </div>
      </div>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {datos.temas.length === 0 ? (
        <Vacio
          icono={<BookOpen size={30} />}
          titulo="Aún no tienes temas"
          texto="Empieza con los temas de ejemplo (SG-SST, estándares mínimos, trabajo en alturas, emergencias, accidentes, gestión ambiental y calidad) o crea uno con tus propios procedimientos."
          accion={
            <div className="flex flex-wrap justify-center gap-3">
              <Boton variante="secundario" onClick={importar} cargando={importando}>
                Importar temas de ejemplo
              </Boton>
              <BotonLink href="/admin/temas/nuevo">Crear tema</BotonLink>
            </div>
          }
        />
      ) : (
        <ol className="space-y-3">
          {datos.temas.map((t, i) => (
            <li key={t.id}>
              <Tarjeta className="flex flex-wrap items-center gap-4 p-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-crema font-titulo text-lg font-bold text-texto-suave">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/temas/${t.id}`} className="font-titulo text-lg font-bold hover:underline">
                      {t.titulo}
                    </Link>
                    {t.tipo === "procedimiento" ? (
                      <Insignia color="bg-dorado-suave text-dorado-oscuro">
                        <FileText size={12} /> Procedimiento propio
                      </Insignia>
                    ) : (
                      <Insignia color="bg-gris text-navy">
                        <Scale size={12} /> Norma
                      </Insignia>
                    )}
                  </div>
                  <p className="text-sm text-texto-suave">
                    {t.norma && `${t.norma} · `}
                    {t.totalLecciones} lecciones · {t.totalPreguntas} preguntas
                  </p>
                </div>
                <button
                  onClick={() => publicar(t)}
                  className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase transition ${t.publicado ? "bg-verde-suave text-verde-oscuro hover:bg-verde/20" : "bg-gris text-texto-suave hover:bg-borde"}`}
                  title={t.publicado ? "Ocultar a los colaboradores" : "Publicar para los colaboradores"}
                >
                  {t.publicado ? "Publicado" : "Borrador"}
                </button>
                <Link href={`/admin/temas/${t.id}`} className="rounded-xl p-2 text-gris-oscuro hover:bg-gris hover:text-texto" aria-label="Editar" title="Editar">
                  <Pencil size={18} />
                </Link>
                <button onClick={() => setBorrando(t)} className="rounded-xl p-2 text-gris-oscuro hover:bg-gris hover:text-naranja-oscuro" aria-label="Eliminar" title="Eliminar">
                  <Trash2 size={18} />
                </button>
              </Tarjeta>
            </li>
          ))}
        </ol>
      )}

      <Confirmar
        abierto={preguntaImportar}
        titulo="Importar temas de ejemplo"
        texto="Se agregan 7 temas con 14 lecciones y 70 preguntas sobre la norma colombiana, sin publicar. Las preguntas son de ejemplo: pídele a un profesional SST con licencia que las revise antes de publicarlas."
        accion="Importar"
        variante="primario"
        cargando={importando}
        onConfirmar={importar}
        onCerrar={() => setPreguntaImportar(false)}
      />
      <Confirmar
        abierto={borrando !== null}
        titulo="Eliminar tema"
        texto={
          <>
            Se elimina <b>{borrando?.titulo}</b> con sus lecciones y el avance que tus colaboradores tengan en él. Para ocultarlo sin
            perder el avance, déjalo como borrador.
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
