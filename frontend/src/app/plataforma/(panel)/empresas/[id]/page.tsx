"use client";

import { ArrowLeft, BookOpen, CalendarClock, ClipboardCheck, Layers, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  AccionesUsuario,
  CamposEmpresa,
  CamposSuscripcion,
  ModalClave,
  ModalUsuario,
  cuerpoSuscripcion,
  suscripcionInicial,
  usePlanes,
  type DatosEmpresa,
  type DatosSuscripcion,
  type DatosUsuario,
} from "@/components/Plataforma";
import { Aviso, Avatar, Barra, Boton, Cargando, Confirmar, Insignia, Modal, Tarjeta } from "@/components/ui";
import { api } from "@/lib/api";
import { fechaCorta, fechaHora, haceCuanto, pesos } from "@/lib/formato";
import { estadoDe, ultimoDia, venceEn, type DetalleEmpresa } from "@/lib/plataforma";
import { useDatos } from "@/lib/useDatos";

export default function EmpresaPlataforma() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { datos: d, error, recargar } = useDatos<DetalleEmpresa>(`/plataforma/empresas/${id}`);
  const [editar, setEditar] = useState(false);
  const [suscripcion, setSuscripcion] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrar, setErrorBorrar] = useState("");
  const [nuevoUsuario, setNuevoUsuario] = useState<DatosUsuario["rol"] | null>(null);
  const [clave, setClave] = useState<{ clave: string; nombre: string } | null>(null);

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!d) return <Cargando />;
  const e = d.empresa;
  const su = d.suscripcion;
  const est = estadoDe(e);

  const eliminar = async () => {
    setBorrando(true);
    setErrorBorrar("");
    try {
      await api(`/plataforma/empresas/${id}`, { metodo: "DELETE" });
      router.replace("/plataforma/empresas");
    } catch (err) {
      setErrorBorrar((err as Error).message);
      setBorrando(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link href="/plataforma/empresas" className="inline-flex items-center gap-1 text-sm font-medium text-verde hover:underline">
        <ArrowLeft size={16} /> Empresas
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl">{e.razonSocial}</h1>
            <Insignia color={est.color}>{est.texto}</Insignia>
          </div>
          <p className="mt-1 text-texto-suave">
            NIT {e.nit} · código de ingreso <span className="font-titulo font-bold tracking-[0.18em] text-texto">{e.codigo}</span> · se registró {fechaCorta(e.creada)}
          </p>
        </div>
        <div className="flex gap-2">
          <Boton variante="secundario" onClick={() => setEditar(true)}>
            <Pencil size={16} /> Editar datos
          </Boton>
          <Boton variante="secundario" onClick={() => setBorrar(true)} className="hover:!border-naranja hover:!text-naranja-oscuro">
            <Trash2 size={16} /> Eliminar
          </Boton>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Suscripción */}
        <Tarjeta className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-texto-suave">Suscripción</p>
              <p className="mt-1 font-titulo text-2xl font-bold">
                Plan {su.plan.nombre} <span className="text-base font-semibold text-texto-suave capitalize">· {su.periodo}</span>
              </p>
            </div>
            <Boton onClick={() => setSuscripcion(true)}>
              <CalendarClock size={17} /> Cambiar
            </Boton>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            <Dato etiqueta="Vigente hasta">
              {fechaCorta(ultimoDia(su.fin))}
              <span className={`block text-xs ${!su.vigente || su.diasRestantes <= 15 ? "font-semibold text-naranja-oscuro" : "text-texto-suave"}`}>{venceEn(e)}</span>
            </Dato>
            <Dato etiqueta="Valor del plan">{pesos(su.periodo === "anual" ? su.plan.precioAnual : su.plan.precioMensual)}</Dato>
            <Dato etiqueta="Total pagado">{pesos(e.pagado)}</Dato>
          </dl>
          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="font-medium">Colaboradores activos</span>
              <span className="font-semibold">
                {su.colaboradoresActivos} / {su.plan.maxColaboradores}
              </span>
            </div>
            <Barra valor={(su.colaboradoresActivos / Math.max(1, su.plan.maxColaboradores)) * 100} color={su.colaboradoresActivos > su.plan.maxColaboradores ? "bg-naranja" : "bg-verde"} />
          </div>
        </Tarjeta>

        {/* Datos */}
        <Tarjeta className="p-6">
          <p className="text-sm font-medium text-texto-suave">Datos de la empresa</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Dato etiqueta="Sector">{e.sector || "—"}</Dato>
            <Dato etiqueta="Empleados">{e.numEmpleados || "—"}</Dato>
            <Dato etiqueta="Ciudad">{e.ciudad}</Dato>
            <Dato etiqueta="Teléfono">{e.telefono}</Dato>
            <Dato etiqueta="Dirección">{e.direccion || "—"}</Dato>
            <Dato etiqueta="Última actividad">{haceCuanto(e.ultimaActividad)}</Dato>
          </dl>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-gris pt-4 text-center">
            <Contador icono={<BookOpen size={16} />} n={d.contenido.temas} texto="temas" />
            <Contador icono={<Layers size={16} />} n={d.contenido.lecciones} texto="lecciones" />
            <Contador icono={<ClipboardCheck size={16} />} n={d.contenido.evaluaciones} texto="evaluaciones" />
          </div>
        </Tarjeta>
      </div>

      {/* Administradores */}
      <Tarjeta className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-gris px-5 py-4">
          <h2 className="text-lg">Administradores ({d.administradores.length})</h2>
          <Boton variante="secundario" tamano="chico" onClick={() => setNuevoUsuario("admin")}>
            <UserPlus size={15} /> Agregar administrador
          </Boton>
        </div>
        <ul className="divide-y divide-gris">
          {d.administradores.map((a) => (
            <li key={a.id} className={`flex flex-wrap items-center gap-4 px-5 py-3 ${a.activo ? "" : "opacity-55"}`}>
              <Avatar nombre={a.nombre} tamano={36} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {a.nombre} {!a.activo && <Insignia>Inactivo</Insignia>}
                </p>
                <p className="text-sm text-texto-suave">
                  {a.email}
                  {a.cargo && ` · ${a.cargo}`}
                </p>
              </div>
              <AccionesUsuario usuario={a} onCambio={recargar} />
            </li>
          ))}
        </ul>
      </Tarjeta>

      {/* Colaboradores */}
      <Tarjeta className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-gris px-5 py-4">
          <h2 className="text-lg">Colaboradores ({d.colaboradores.length})</h2>
          <Boton variante="secundario" tamano="chico" onClick={() => setNuevoUsuario("colaborador")}>
            <Plus size={15} /> Agregar colaborador
          </Boton>
        </div>
        {d.colaboradores.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-texto-suave">Esta empresa todavía no tiene colaboradores.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="px-5 py-3">Colaborador</th>
                  <th className="px-4 py-3">Cargo y área</th>
                  <th className="px-4 py-3">Avance</th>
                  <th className="px-4 py-3">Evaluaciones</th>
                  <th className="px-4 py-3">XP</th>
                  <th className="px-4 py-3">Última práctica</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gris">
                {d.colaboradores.map((c) => (
                  <tr key={c.id} className={c.activo ? "" : "opacity-55"}>
                    <td className="px-5 py-3">
                      <p className="font-semibold">
                        {c.nombre} {!c.activo && <Insignia>Inactivo</Insignia>}
                      </p>
                      <p className="text-xs text-texto-suave">
                        Doc. {c.documento}
                        {c.email && ` · ${c.email}`}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {c.cargo || "—"}
                      <p className="text-xs text-texto-suave">{c.area}</p>
                    </td>
                    <td className="w-40 px-4 py-3">
                      <p className="mb-1 text-xs font-semibold">{c.avance}%</p>
                      <Barra valor={c.avance} alto="h-1.5" />
                    </td>
                    <td className="px-4 py-3">
                      {c.evaluacionesPresentadas === 0 ? (
                        <span className="text-texto-suave">Sin presentar</span>
                      ) : (
                        <>
                          {c.promedioEvaluaciones}% <span className="text-xs text-texto-suave">({c.evaluacionesAprobadas}/{c.evaluacionesPresentadas} aprobadas)</span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{c.xp}</td>
                    <td className="px-4 py-3 text-texto-suave">{haceCuanto(c.ultimaPractica)}</td>
                    <td className="px-4 py-3">
                      <AccionesUsuario usuario={{ ...c, rol: "colaborador" }} onCambio={recargar} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      {/* Pagos */}
      <Tarjeta className="overflow-hidden">
        <h2 className="border-b border-gris px-5 py-4 text-lg">Pagos</h2>
        {!su.pagos?.length ? (
          <p className="px-5 py-10 text-center text-sm text-texto-suave">Sin pagos registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Medio y referencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gris">
                {su.pagos.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3">{fechaHora(p.creado)}</td>
                    <td className="px-4 py-3 capitalize">
                      {p.planId} · {p.periodo}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{pesos(p.valor)}</td>
                    <td className="px-4 py-3">
                      <Insignia color={p.estado === "aprobado" ? "bg-verde-suave text-verde-oscuro" : "bg-naranja-suave text-naranja-oscuro"}>{p.estado}</Insignia>
                    </td>
                    <td className="px-4 py-3 text-texto-suave">
                      {p.proveedor} · {p.referencia}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      <EditarEmpresa abierto={editar} onCerrar={() => setEditar(false)} id={id} inicial={e} onListo={recargar} />
      <EditarSuscripcion abierto={suscripcion} onCerrar={() => setSuscripcion(false)} id={id} detalle={d} onListo={recargar} />
      <ModalUsuario
        abierto={nuevoUsuario !== null}
        onCerrar={() => setNuevoUsuario(null)}
        empresaId={id}
        rolInicial={nuevoUsuario ?? "colaborador"}
        onListo={(claveTemporal, nombre) => {
          setNuevoUsuario(null);
          recargar();
          if (claveTemporal) setClave({ clave: claveTemporal, nombre });
        }}
      />
      <ModalClave clave={clave?.clave ?? null} nombre={clave?.nombre ?? ""} onCerrar={() => setClave(null)} />
      <Confirmar
        abierto={borrar}
        titulo={`¿Eliminar ${e.razonSocial}?`}
        texto={
          <>
            Se borran la empresa, sus {d.administradores.length + d.colaboradores.length} usuarios, sus temas, evaluaciones, resultados y pagos. <strong className="text-texto">No se puede deshacer.</strong>
            {errorBorrar && (
              <span className="mt-3 block">
                <Aviso>{errorBorrar}</Aviso>
              </span>
            )}
          </>
        }
        accion="Eliminar empresa"
        cargando={borrando}
        onConfirmar={eliminar}
        onCerrar={() => setBorrar(false)}
      />
    </div>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-texto-suave">{etiqueta}</dt>
      <dd className="mt-0.5 font-semibold">{children}</dd>
    </div>
  );
}

function Contador({ icono, n, texto }: { icono: ReactNode; n: number; texto: string }) {
  return (
    <div>
      <p className="flex items-center justify-center gap-1.5 font-titulo text-xl font-bold">
        <span className="text-verde">{icono}</span> {n}
      </p>
      <p className="text-xs text-texto-suave">{texto}</p>
    </div>
  );
}

function EditarEmpresa({ abierto, onCerrar, id, inicial, onListo }: { abierto: boolean; onCerrar: () => void; id: string; inicial: DatosEmpresa; onListo: () => void }) {
  const [datos, setDatos] = useState<DatosEmpresa>(inicial);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [abiertoAntes, setAbiertoAntes] = useState(false);
  // Al abrir, parte de los datos actuales.
  if (abierto !== abiertoAntes) {
    setAbiertoAntes(abierto);
    if (abierto) {
      setDatos(inicial);
      setError("");
    }
  }
  const guardar = async (ev: FormEvent) => {
    ev.preventDefault();
    setEnviando(true);
    setError("");
    try {
      await api(`/plataforma/empresas/${id}`, { metodo: "PUT", cuerpo: datos });
      onCerrar();
      onListo();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Datos de la empresa" ancho="max-w-2xl">
      <form onSubmit={guardar} className="space-y-5">
        <CamposEmpresa datos={datos} onCambio={setDatos} />
        {error && <Aviso>{error}</Aviso>}
        <div className="flex justify-end gap-3">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={enviando}>
            Guardar
          </Boton>
        </div>
      </form>
    </Modal>
  );
}

function EditarSuscripcion({ abierto, onCerrar, id, detalle, onListo }: { abierto: boolean; onCerrar: () => void; id: string; detalle: DetalleEmpresa; onListo: () => void }) {
  const planes = usePlanes();
  const [datos, setDatos] = useState<DatosSuscripcion>(() => suscripcionInicial(detalle.suscripcion));
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [abiertoAntes, setAbiertoAntes] = useState(false);
  if (abierto !== abiertoAntes) {
    setAbiertoAntes(abierto);
    if (abierto) {
      setDatos(suscripcionInicial(detalle.suscripcion));
      setError("");
    }
  }
  const plan = planes.find((p) => p.id === datos.planId);
  const excede = plan && detalle.suscripcion.colaboradoresActivos > plan.maxColaboradores;
  const guardar = async (ev: FormEvent) => {
    ev.preventDefault();
    setEnviando(true);
    setError("");
    try {
      await api(`/plataforma/empresas/${id}/suscripcion`, { metodo: "PUT", cuerpo: cuerpoSuscripcion(datos) });
      onCerrar();
      onListo();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Suscripción" ancho="max-w-2xl">
      <form onSubmit={guardar} className="space-y-5">
        <CamposSuscripcion datos={datos} onCambio={setDatos} planes={planes} />
        {excede && (
          <Aviso tipo="info">
            La empresa tiene {detalle.suscripcion.colaboradoresActivos} colaboradores activos y el plan {plan.nombre} permite {plan.maxColaboradores}. Siguen activos, pero no podrá agregar más.
          </Aviso>
        )}
        {error && <Aviso>{error}</Aviso>}
        <div className="flex justify-end gap-3">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={enviando}>
            Guardar suscripción
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
