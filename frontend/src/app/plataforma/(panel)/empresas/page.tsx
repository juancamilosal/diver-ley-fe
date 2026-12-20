"use client";

import { Building2, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import {
  CamposEmpresa,
  CamposSuscripcion,
  CamposUsuario,
  ModalClave,
  cuerpoSuscripcion,
  empresaVacia,
  suscripcionInicial,
  usePlanes,
  usuarioVacio,
  type DatosEmpresa,
  type DatosSuscripcion,
  type DatosUsuario,
} from "@/components/Plataforma";
import { Aviso, Barra, Boton, Cargando, Insignia, Modal, Tarjeta, Vacio } from "@/components/ui";
import { api } from "@/lib/api";
import { fechaCorta, haceCuanto } from "@/lib/formato";
import { estadoDe, ultimoDia, venceEn, type EmpresaPlataforma } from "@/lib/plataforma";
import { useDatos } from "@/lib/useDatos";

const filtros = [
  { valor: "", texto: "Todas" },
  { valor: "activa", texto: "Activas" },
  { valor: "prueba", texto: "En prueba" },
  { valor: "cancelada", texto: "Canceladas" },
  { valor: "vencida", texto: "Vencidas" },
  { valor: "porVencer", texto: "Vencen en 15 días" },
];

export default function EmpresasPlataforma() {
  const router = useRouter();
  const { datos, error, recargar } = useDatos<EmpresaPlataforma[]>("/plataforma/empresas");
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltro] = useState("");
  const [nueva, setNueva] = useState(false);

  const lista = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return (datos ?? []).filter((e) => {
      if (q && ![e.razonSocial, e.nit, e.codigo, e.ciudad, e.adminEmail ?? "", e.adminNombre ?? ""].some((t) => t.toLowerCase().includes(q))) return false;
      if (filtro === "porVencer") return e.vigente && e.diasRestantes <= 15;
      return !filtro || estadoDe(e).clave === filtro;
    });
  }, [datos, buscar, filtro]);

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">Empresas</h1>
          <p className="mt-1 text-texto-suave">{datos.length} empresas en la plataforma.</p>
        </div>
        <Boton onClick={() => setNueva(true)}>
          <Plus size={18} /> Nueva empresa
        </Boton>
      </div>

      {datos.length === 0 ? (
        <Vacio icono={<Building2 />} titulo="Todavía no hay empresas" texto="Las empresas aparecen aquí cuando se registran desde la página o cuando las creas tú." />
      ) : (
        <Tarjeta className="overflow-hidden">
          <div className="flex flex-wrap gap-3 border-b border-gris p-4">
            <label className="relative min-w-60 flex-1">
              <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-gris-oscuro" />
              <input
                value={buscar}
                onChange={(e) => setBuscar(e.target.value)}
                placeholder="Buscar por nombre, NIT, código, ciudad o administrador"
                aria-label="Buscar empresas"
                className="h-11 w-full rounded-2xl border border-borde pr-3 pl-10 outline-none focus:border-verde"
              />
            </label>
            <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por estado" className="h-11 rounded-2xl border border-borde bg-white px-3 outline-none focus:border-verde">
              {filtros.map((f) => (
                <option key={f.valor} value={f.valor}>
                  {f.texto}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Administrador</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Vence</th>
                  <th className="px-4 py-3">Colaboradores</th>
                  <th className="px-4 py-3">Actividad</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gris">
                {lista.map((e) => {
                  const est = estadoDe(e);
                  return (
                    <tr key={e.id} onClick={() => router.push(`/plataforma/empresas/${e.id}`)} className="cursor-pointer hover:bg-fondo">
                      <td className="px-4 py-3">
                        <Link href={`/plataforma/empresas/${e.id}`} className="font-semibold hover:underline" onClick={(ev) => ev.stopPropagation()}>
                          {e.razonSocial}
                        </Link>
                        <p className="text-xs text-texto-suave">
                          NIT {e.nit} · {e.ciudad} · código <span className="font-semibold tracking-wider">{e.codigo}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{e.adminNombre ?? "—"}</p>
                        <p className="text-xs text-texto-suave">{e.adminEmail}</p>
                      </td>
                      <td className="px-4 py-3">
                        {e.plan}
                        <p className="text-xs text-texto-suave capitalize">{e.periodo}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Insignia color={est.color}>{est.texto}</Insignia>
                      </td>
                      <td className="px-4 py-3">
                        {fechaCorta(ultimoDia(e.fin))}
                        <p className={`text-xs ${!e.vigente || e.diasRestantes <= 15 ? "font-semibold text-naranja-oscuro" : "text-texto-suave"}`}>{venceEn(e)}</p>
                      </td>
                      <td className="w-44 px-4 py-3">
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="font-semibold">
                            {e.activos} / {e.maxColaboradores}
                          </span>
                          {e.colaboradores > e.activos && <span className="text-texto-suave">{e.colaboradores - e.activos} inactivos</span>}
                        </div>
                        <Barra valor={(e.activos / Math.max(1, e.maxColaboradores)) * 100} color={e.activos > e.maxColaboradores ? "bg-naranja" : "bg-verde"} alto="h-1.5" />
                      </td>
                      <td className="px-4 py-3 text-texto-suave">{haceCuanto(e.ultimaActividad)}</td>
                    </tr>
                  );
                })}
                {lista.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-texto-suave">
                      Ninguna empresa coincide con la búsqueda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      )}

      <NuevaEmpresa abierto={nueva} onCerrar={() => setNueva(false)} onCreada={recargar} />
    </div>
  );
}

function NuevaEmpresa({ abierto, onCerrar, onCreada }: { abierto: boolean; onCerrar: () => void; onCreada: () => void }) {
  const router = useRouter();
  const planes = usePlanes();
  const [empresa, setEmpresa] = useState<DatosEmpresa>(empresaVacia);
  const [suscripcion, setSuscripcion] = useState<DatosSuscripcion>(suscripcionInicial());
  const [admin, setAdmin] = useState<DatosUsuario>(usuarioVacio("admin"));
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [creada, setCreada] = useState<{ id: string; clave: string | null; codigo: string } | null>(null);

  const limpiar = () => {
    setEmpresa(empresaVacia);
    setSuscripcion(suscripcionInicial());
    setAdmin(usuarioVacio("admin"));
    setError("");
  };

  const crear = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const r = await api<{ empresa: EmpresaPlataforma; claveTemporal?: string }>("/plataforma/empresas", {
        cuerpo: { empresa, suscripcion: cuerpoSuscripcion(suscripcion), admin },
      });
      onCerrar();
      onCreada();
      if (r.claveTemporal) setCreada({ id: r.empresa.id, clave: r.claveTemporal, codigo: r.empresa.codigo });
      else router.push(`/plataforma/empresas/${r.empresa.id}`);
      limpiar();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const seccion = "text-xs font-semibold tracking-[0.12em] text-texto-suave uppercase";
  return (
    <>
      <Modal abierto={abierto} onCerrar={onCerrar} titulo="Nueva empresa" ancho="max-w-2xl">
        <form onSubmit={crear} className="space-y-6">
          <section className="space-y-3">
            <h3 className={seccion}>Datos de la empresa</h3>
            <CamposEmpresa datos={empresa} onCambio={setEmpresa} />
          </section>
          <section className="space-y-3 border-t border-gris pt-5">
            <h3 className={seccion}>Suscripción</h3>
            <CamposSuscripcion datos={suscripcion} onCambio={setSuscripcion} planes={planes} />
          </section>
          <section className="space-y-3 border-t border-gris pt-5">
            <h3 className={seccion}>Administrador de la empresa</h3>
            <CamposUsuario datos={admin} onCambio={setAdmin} nuevo conRol={false} />
          </section>
          {error && <Aviso>{error}</Aviso>}
          <div className="flex justify-end gap-3">
            <Boton type="button" variante="secundario" onClick={onCerrar}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={enviando}>
              Crear empresa
            </Boton>
          </div>
        </form>
      </Modal>
      <ModalClave
        clave={creada?.clave ?? null}
        nombre="el administrador"
        extra={
          <p className="mt-4 text-sm text-texto-suave">
            Los colaboradores entrarán con el código de la empresa: <strong className="tracking-wider text-texto">{creada?.codigo}</strong>
          </p>
        }
        onCerrar={() => {
          const id = creada?.id;
          setCreada(null);
          if (id) router.push(`/plataforma/empresas/${id}`);
        }}
      />
    </>
  );
}
