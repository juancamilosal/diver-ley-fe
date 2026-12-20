"use client";

import { Flame, KeyRound, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ClaveEntregada, FormularioColaborador } from "@/components/FormularioColaborador";
import { Aviso, Avatar, Barra, Boton, Cargando, Confirmar, Insignia, Modal, Tarjeta, Vacio } from "@/components/ui";
import { api, type Colaborador } from "@/lib/api";
import { haceCuanto } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

interface Lista {
  colaboradores: Colaborador[];
  activos: number;
  maxColaboradores: number;
}

export default function Colaboradores() {
  const { datos, error, recargar } = useDatos<Lista>("/admin/colaboradores");
  const [busqueda, setBusqueda] = useState("");
  const [area, setArea] = useState("");
  const [editando, setEditando] = useState<Colaborador | "nuevo" | null>(null);
  const [borrando, setBorrando] = useState<Colaborador | null>(null);
  const [restableciendo, setRestableciendo] = useState<Colaborador | null>(null);
  const [clave, setClave] = useState<{ nombre: string; documento: string; clave: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");

  const areas = useMemo(() => [...new Set((datos?.colaboradores ?? []).map((c) => c.area).filter(Boolean))].sort(), [datos]);
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (datos?.colaboradores ?? []).filter(
      (c) =>
        (!area || c.area === area) &&
        (!q || [c.nombre, c.documento, c.email, c.cargo].some((v) => v?.toLowerCase().includes(q))),
    );
  }, [datos, busqueda, area]);

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;
  const lleno = datos.activos >= datos.maxColaboradores;

  const eliminar = async () => {
    if (!borrando) return;
    setOcupado(true);
    try {
      await api(`/admin/colaboradores/${borrando.id}`, { metodo: "DELETE" });
      setBorrando(null);
      recargar();
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  const restablecer = async () => {
    if (!restableciendo) return;
    setOcupado(true);
    try {
      const r = await api<{ claveTemporal: string }>(`/admin/colaboradores/${restableciendo.id}/clave`, { metodo: "POST" });
      setClave({ nombre: restableciendo.nombre, documento: restableciendo.documento ?? "", clave: r.claveTemporal });
      setRestableciendo(null);
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">Colaboradores</h1>
          <p className="mt-1 text-texto-suave">
            {datos.activos} de {datos.maxColaboradores} cupos activos de tu plan.
          </p>
        </div>
        <Boton onClick={() => setEditando("nuevo")} disabled={lleno} title={lleno ? "Llegaste al límite de tu plan" : undefined}>
          <Plus size={20} strokeWidth={3} /> Nuevo colaborador
        </Boton>
      </div>
      <Barra valor={(datos.activos / datos.maxColaboradores) * 100} color={lleno ? "bg-naranja" : "bg-verde"} alto="h-2" />
      {lleno && (
        <Aviso tipo="info">
          Llegaste al límite de tu plan.{" "}
          <Link href="/admin/suscripcion" className="font-extrabold underline">
            Cambia de plan
          </Link>{" "}
          o desactiva a alguien para agregar más.
        </Aviso>
      )}
      {aviso && <Aviso>{aviso}</Aviso>}

      {datos.colaboradores.length === 0 ? (
        <Vacio
          icono={<Users size={30} />}
          titulo="Agrega a tu primer colaborador"
          texto="Con su número de documento, el código de tu empresa y la contraseña que le entregues, entra a la app del celular o a la web."
          accion={<Boton onClick={() => setEditando("nuevo")}>Nuevo colaborador</Boton>}
        />
      ) : (
        <Tarjeta className="overflow-hidden">
          <div className="flex flex-wrap gap-3 border-b-2 border-gris p-4">
            <label className="relative min-w-60 flex-1">
              <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-gris-oscuro" />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, documento o cargo"
                aria-label="Buscar colaboradores"
                className="h-11 w-full rounded-2xl border-2 border-borde pr-3 pl-10 outline-none focus:border-verde"
              />
            </label>
            <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Filtrar por área" className="h-11 rounded-2xl border-2 border-borde bg-white px-3 outline-none focus:border-verde">
              <option value="">Todas las áreas</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="px-4 py-3">Colaborador</th>
                  <th className="px-4 py-3">Área</th>
                  <th className="px-4 py-3">Avance</th>
                  <th className="px-4 py-3">Evaluaciones</th>
                  <th className="px-4 py-3">Racha</th>
                  <th className="px-4 py-3">Última práctica</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-gris">
                {filtrados.map((c) => (
                  <tr key={c.id} className={c.activo ? "" : "opacity-55"}>
                    <td className="px-4 py-3">
                      <Link href={`/admin/colaboradores/${c.id}`} className="flex items-center gap-3 hover:underline">
                        <Avatar nombre={c.nombre} tamano={36} />
                        <span>
                          <span className="block font-bold">{c.nombre}</span>
                          <span className="block text-xs text-texto-suave">
                            {c.cargo || "Sin cargo"} · CC {c.documento}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">{c.area || <span className="text-gris-oscuro">—</span>}</td>
                    <td className="w-40 px-4 py-3">
                      <span className="mb-1 block text-xs font-bold">
                        {c.leccionesCompletadas}/{c.totalLecciones} lecciones
                      </span>
                      <Barra valor={c.avance} alto="h-2" />
                    </td>
                    <td className="px-4 py-3">
                      {c.promedioEvaluaciones === null ? (
                        <span className="text-gris-oscuro">Sin presentar</span>
                      ) : (
                        <span>
                          <span className="font-bold">{c.promedioEvaluaciones} %</span>{" "}
                          <span className="text-xs text-texto-suave">
                            ({c.evaluacionesAprobadas}/{c.evaluacionesPresentadas} aprobadas)
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`flex items-center gap-1 font-bold ${c.racha > 0 ? "text-naranja" : "text-gris-oscuro"}`}>
                        <Flame size={16} fill={c.racha > 0 ? "currentColor" : "none"} /> {c.racha}
                      </span>
                    </td>
                    <td className="px-4 py-3">{c.activo ? haceCuanto(c.ultimaPractica) : <Insignia>Inactivo</Insignia>}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <BotonIcono titulo="Editar" onClick={() => setEditando(c)}>
                          <Pencil size={17} />
                        </BotonIcono>
                        <BotonIcono titulo="Asignar contraseña nueva" onClick={() => setRestableciendo(c)}>
                          <KeyRound size={17} />
                        </BotonIcono>
                        <BotonIcono titulo="Eliminar" peligro onClick={() => setBorrando(c)}>
                          <Trash2 size={17} />
                        </BotonIcono>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtrados.length === 0 && <p className="p-6 text-center text-texto-suave">Nadie coincide con la búsqueda.</p>}
          </div>
        </Tarjeta>
      )}

      <Modal abierto={editando !== null} onCerrar={() => setEditando(null)} titulo={editando === "nuevo" ? "Nuevo colaborador" : "Editar colaborador"}>
        {editando !== null && (
          <FormularioColaborador
            colaborador={editando === "nuevo" ? null : editando}
            areas={areas}
            onGuardado={(r) => {
              setEditando(null);
              recargar();
              if (r.claveTemporal) setClave({ nombre: r.colaborador.nombre, documento: r.colaborador.documento ?? "", clave: r.claveTemporal });
            }}
          />
        )}
      </Modal>

      <Modal abierto={clave !== null} onCerrar={() => setClave(null)} titulo="Datos de ingreso">
        {clave && <ClaveEntregada {...clave} onListo={() => setClave(null)} />}
      </Modal>

      <Confirmar
        abierto={borrando !== null}
        titulo="Eliminar colaborador"
        texto={
          <>
            Se eliminará a <b>{borrando?.nombre}</b> con todo su avance y sus calificaciones. Si solo quieres liberar el cupo,
            mejor desactívalo desde Editar: así conservas su historial.
          </>
        }
        accion="Eliminar"
        cargando={ocupado}
        onConfirmar={eliminar}
        onCerrar={() => setBorrando(null)}
      />
      <Confirmar
        abierto={restableciendo !== null}
        titulo="Asignar contraseña nueva"
        texto={
          <>
            Se generará una contraseña nueva para <b>{restableciendo?.nombre}</b>. La anterior deja de funcionar.
          </>
        }
        accion="Generar"
        variante="primario"
        cargando={ocupado}
        onConfirmar={restablecer}
        onCerrar={() => setRestableciendo(null)}
      />
    </div>
  );
}

function BotonIcono({ titulo, peligro, onClick, children }: { titulo: string; peligro?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={titulo}
      aria-label={titulo}
      className={`rounded-xl p-2 text-gris-oscuro transition hover:bg-gris ${peligro ? "hover:text-naranja-oscuro" : "hover:text-texto"}`}
    >
      {children}
    </button>
  );
}
