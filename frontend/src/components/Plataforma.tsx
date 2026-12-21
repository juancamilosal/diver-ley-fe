"use client";

import { Building2, Check, Copy, CreditCard, FileText, KeyRound, LayoutDashboard, LogOut, Pencil, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Avatar, Aviso, Boton, Campo, CampoNIT, Cargando, Confirmar, Insignia, Interruptor, Logo, Modal, Selector } from "@/components/ui";
import { api, type Empresa, type Pago, type Plan, type Suscripcion } from "@/lib/api";
import { pesos } from "@/lib/formato";
import { hoyBogota, sumarFecha, ultimoDia, type AdminPlataforma } from "@/lib/plataforma";

// ---------------------------------------------------------------------------
// Sesión y marco del panel

const Contexto = createContext<AdminPlataforma | null>(null);

export function useAdminPlataforma() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useAdminPlataforma va dentro de <ConSesionPlataforma>");
  return c;
}

export function ConSesionPlataforma({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminPlataforma | null>(null);
  useEffect(() => {
    api<AdminPlataforma>("/plataforma/yo")
      .then(setAdmin)
      .catch(() => router.replace("/plataforma/ingresar"));
  }, [router]);
  if (!admin) return <Cargando />;
  return <Contexto.Provider value={admin}>{children}</Contexto.Provider>;
}

export async function salirPlataforma() {
  await api("/auth/salir", { metodo: "POST" }).catch(() => {});
  // Recarga completa a propósito: limpia el estado de la sesión anterior.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/plataforma/ingresar";
}

const menu = [
  { href: "/plataforma", texto: "Resumen", icono: LayoutDashboard },
  { href: "/plataforma/empresas", texto: "Empresas", icono: Building2 },
  { href: "/plataforma/usuarios", texto: "Usuarios", icono: Users },
  { href: "/plataforma/pagos", texto: "Pagos", icono: CreditCard },
];

export function MarcoPlataforma({ children }: { children: ReactNode }) {
  const admin = useAdminPlataforma();
  const ruta = usePathname();
  const activo = (href: string) => (href === "/plataforma" ? ruta === "/plataforma" : ruta.startsWith(href));
  return (
    <div className="flex min-h-screen flex-1">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#070d19] px-3 py-5 text-white lg:flex">
        <Link href="/plataforma" className="mb-1 px-3">
          <Logo tamano={34} conTexto claro />
        </Link>
        <p className="mb-6 px-3 pt-4">
          <span className="rounded-md bg-dorado/15 px-2 py-1 text-[11px] font-semibold tracking-[0.14em] text-dorado uppercase">Plataforma</span>
        </p>
        <nav className="flex flex-1 flex-col gap-0.5">
          {menu.map(({ href, texto, icono: Icono }) => (
            <Link
              key={href}
              href={href}
              aria-current={activo(href) ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                activo(href) ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
              }`}
            >
              {activo(href) && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-dorado" />}
              <Icono size={18} className={activo(href) ? "text-dorado" : ""} /> {texto}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-white/10 px-1 pt-4">
          <Avatar nombre={admin.nombre} tamano={34} color="bg-dorado-oscuro" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{admin.nombre}</p>
            <p className="truncate text-xs text-white/50">{admin.email}</p>
          </div>
          <button onClick={salirPlataforma} className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 bg-[#070d19] text-white lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="flex items-center gap-2">
              <Logo tamano={30} conTexto claro />
              <span className="rounded-md bg-dorado/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-widest text-dorado uppercase">Plataforma</span>
            </span>
            <button onClick={salirPlataforma} className="rounded-lg p-2 text-white/60" aria-label="Cerrar sesión">
              <LogOut size={19} />
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2.5">
            {menu.map(({ href, texto, icono: Icono }) => (
              <Link key={href} href={href} className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium ${activo(href) ? "bg-white/15 text-white" : "text-white/60"}`}>
                <Icono size={15} /> {texto}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-10 md:py-9">{children}</main>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Planes (los carga una vez cada formulario)

const coloresPago: Record<string, string> = {
  aprobado: "bg-verde-suave text-verde-oscuro",
  pendiente: "bg-dorado-suave text-dorado-oscuro",
  rechazado: "bg-naranja-suave text-naranja-oscuro",
  reembolsado: "bg-gris text-texto-suave",
};

/** Estado del pago, con el detalle de la pasarela al pasar el mouse. */
export function EstadoPago({ pago }: { pago: Pago }) {
  return (
    <span title={pago.detalle || undefined} className="inline-flex gap-1">
      <Insignia color={coloresPago[pago.estado] ?? coloresPago.rechazado}>{pago.estado}</Insignia>
      {pago.prueba && <Insignia color="bg-casco text-navy">prueba</Insignia>}
    </span>
  );
}

/** Medio, referencia y enlace a la cuenta de cobro en PDF. */
export function MedioPago({ pago }: { pago: Pago }) {
  return (
    <div className="flex flex-col gap-1">
      <span>
        {pago.proveedor === "mercadopago" ? "Mercado Pago" : pago.proveedor} · {pago.idProveedor || pago.referencia}
      </span>
      {(pago.numeroCobro != null || (pago.prueba && pago.estado === "aprobado")) && (
        <a
          href={`/api/plataforma/pagos/${pago.id}/cuenta-cobro`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 font-semibold text-verde hover:text-verde-oscuro"
        >
          <FileText size={14} /> Cuenta de cobro {pago.numeroCobro != null ? `N.º ${String(pago.numeroCobro).padStart(4, "0")}` : "de prueba"}
        </a>
      )}
    </div>
  );
}

export function usePlanes() {
  const [planes, setPlanes] = useState<Plan[]>([]);
  useEffect(() => {
    api<{ planes: Plan[] }>("/planes")
      .then((d) => setPlanes(d.planes))
      .catch(() => {});
  }, []);
  return planes;
}

// ---------------------------------------------------------------------------
// Formularios

export type DatosEmpresa = Omit<Empresa, "id" | "codigo" | "creada">;

export const empresaVacia: DatosEmpresa = { razonSocial: "", nit: "", sector: "", ciudad: "", direccion: "", telefono: "", numEmpleados: "" };

const rangosEmpleados = ["", "1 a 10", "11 a 50", "51 a 200", "201 a 500", "Más de 500"];

export function CamposEmpresa({ datos, onCambio }: { datos: DatosEmpresa; onCambio: (d: DatosEmpresa) => void }) {
  const c = (k: keyof DatosEmpresa) => (e: { target: { value: string } }) => onCambio({ ...datos, [k]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Razón social" value={datos.razonSocial} onChange={c("razonSocial")} required className="sm:col-span-2" />
      <CampoNIT valor={datos.nit} onValor={(nit) => onCambio({ ...datos, nit })} />
      <Campo etiqueta="Sector" value={datos.sector} onChange={c("sector")} placeholder="Construcción" />
      <Campo etiqueta="Ciudad" value={datos.ciudad} onChange={c("ciudad")} required />
      <Campo etiqueta="Teléfono" value={datos.telefono} onChange={c("telefono")} required />
      <Campo etiqueta="Dirección" value={datos.direccion} onChange={c("direccion")} />
      <Selector etiqueta="Número de empleados" value={datos.numEmpleados} onChange={c("numEmpleados")} opciones={rangosEmpleados.map((r) => ({ valor: r, texto: r || "Sin dato" }))} />
    </div>
  );
}

export interface DatosSuscripcion {
  planId: string;
  estado: "prueba" | "activa" | "cancelada";
  periodo: "mensual" | "anual";
  fin: string;
  registrarPago: boolean;
  valor: string;
  referencia: string;
}

export function suscripcionInicial(s?: Pick<Suscripcion, "plan" | "estado" | "periodo" | "fin">): DatosSuscripcion {
  if (s) return { planId: s.plan.id, estado: s.estado, periodo: s.periodo, fin: ultimoDia(s.fin), registrarPago: false, valor: "", referencia: "" };
  return { planId: "basico", estado: "prueba", periodo: "mensual", fin: sumarFecha(hoyBogota(), 14), registrarPago: false, valor: "", referencia: "" };
}

/** Lo que espera la API. */
export function cuerpoSuscripcion(d: DatosSuscripcion) {
  return {
    planId: d.planId,
    estado: d.estado,
    periodo: d.periodo,
    fin: d.fin,
    pago: d.registrarPago ? { valor: Number(d.valor.replace(/\D/g, "")), referencia: d.referencia } : undefined,
  };
}

export function CamposSuscripcion({ datos, onCambio, planes }: { datos: DatosSuscripcion; onCambio: (d: DatosSuscripcion) => void; planes: Plan[] }) {
  const plan = planes.find((p) => p.id === datos.planId);
  const precio = plan ? (datos.periodo === "anual" ? plan.precioAnual : plan.precioMensual) : 0;
  const atajo = (texto: string, dias: number, meses = 0) => (
    <button type="button" onClick={() => onCambio({ ...datos, fin: sumarFecha(hoyBogota(), dias, meses) })} className="rounded-lg border border-borde bg-white px-2.5 py-1 text-xs font-medium hover:border-verde hover:text-verde">
      {texto}
    </button>
  );
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Selector
          etiqueta="Plan"
          value={datos.planId}
          onChange={(e) => onCambio({ ...datos, planId: e.target.value })}
          opciones={planes.map((p) => ({ valor: p.id, texto: `${p.nombre} (${p.maxColaboradores})` }))}
        />
        <Selector
          etiqueta="Estado"
          value={datos.estado}
          onChange={(e) => onCambio({ ...datos, estado: e.target.value as DatosSuscripcion["estado"] })}
          opciones={[
            { valor: "prueba", texto: "Prueba" },
            { valor: "activa", texto: "Activa" },
            { valor: "cancelada", texto: "Cancelada" },
          ]}
        />
        <Selector
          etiqueta="Periodo"
          value={datos.periodo}
          onChange={(e) => onCambio({ ...datos, periodo: e.target.value as DatosSuscripcion["periodo"] })}
          opciones={[
            { valor: "mensual", texto: "Mensual" },
            { valor: "anual", texto: "Anual" },
          ]}
        />
      </div>
      <div>
        <Campo etiqueta="Vigente hasta (incluido)" type="date" value={datos.fin} onChange={(e) => onCambio({ ...datos, fin: e.target.value })} required />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-texto-suave">Desde hoy:</span>
          {atajo("14 días", 14)}
          {atajo("1 mes", 0, 1)}
          {atajo("3 meses", 0, 3)}
          {atajo("1 año", 0, 12)}
          {atajo("Vencer hoy", -1)}
        </div>
      </div>
      <div className="rounded-xl border border-borde bg-fondo p-4">
        <Interruptor
          activo={datos.registrarPago}
          onCambio={(v) => onCambio({ ...datos, registrarPago: v, valor: v && !datos.valor && precio ? String(precio) : datos.valor })}
          etiqueta="Registrar un pago recibido"
          ayuda="Queda en el historial de pagos de la empresa (por ejemplo, una transferencia)."
        />
        {datos.registrarPago && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Valor (COP)" inputMode="numeric" value={datos.valor} onChange={(e) => onCambio({ ...datos, valor: e.target.value })} ayuda={precio ? `Precio del plan: ${pesos(precio)}` : undefined} required />
            <Campo etiqueta="Referencia" value={datos.referencia} onChange={(e) => onCambio({ ...datos, referencia: e.target.value })} placeholder="Transferencia Bancolombia 12345" />
          </div>
        )}
      </div>
    </div>
  );
}

export interface DatosUsuario {
  rol: "admin" | "colaborador";
  nombre: string;
  email: string;
  documento: string;
  cargo: string;
  area: string;
  clave: string;
  activo: boolean;
}

export function usuarioVacio(rol: DatosUsuario["rol"]): DatosUsuario {
  return { rol, nombre: "", email: "", documento: "", cargo: "", area: "", clave: "", activo: true };
}

export function CamposUsuario({ datos, onCambio, nuevo, conRol = true }: { datos: DatosUsuario; onCambio: (d: DatosUsuario) => void; nuevo: boolean; conRol?: boolean }) {
  const c = (k: keyof DatosUsuario) => (e: { target: { value: string } }) => onCambio({ ...datos, [k]: e.target.value });
  const admin = datos.rol === "admin";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {conRol && (
        <Selector
          etiqueta="Rol"
          value={datos.rol}
          onChange={(e) => onCambio({ ...datos, rol: e.target.value as DatosUsuario["rol"] })}
          opciones={[
            { valor: "colaborador", texto: "Colaborador (entra con código y documento)" },
            { valor: "admin", texto: "Administrador de la empresa (entra con correo)" },
          ]}
          className="sm:col-span-2"
        />
      )}
      <Campo etiqueta="Nombre completo" value={datos.nombre} onChange={c("nombre")} required className="sm:col-span-2" />
      <Campo etiqueta={admin ? "Correo" : "Correo (opcional)"} type="email" value={datos.email} onChange={c("email")} required={admin} />
      <Campo etiqueta={admin ? "Documento (opcional)" : "Documento"} value={datos.documento} onChange={c("documento")} required={!admin} />
      <Campo etiqueta="Cargo" value={datos.cargo} onChange={c("cargo")} />
      <Campo etiqueta="Área" value={datos.area} onChange={c("area")} />
      <Campo
        etiqueta={nuevo ? "Contraseña (opcional)" : "Nueva contraseña (opcional)"}
        type="text"
        autoComplete="off"
        value={datos.clave}
        onChange={c("clave")}
        ayuda={nuevo ? "Si la dejas vacía, se genera una provisional." : "Déjala vacía para no cambiarla."}
        className="sm:col-span-2"
      />
      {!nuevo && (
        <div className="sm:col-span-2">
          <Interruptor activo={datos.activo} onCambio={(v) => onCambio({ ...datos, activo: v })} etiqueta="Activo" ayuda="Un usuario inactivo no puede ingresar." />
        </div>
      )}
    </div>
  );
}

/** Muestra una contraseña provisional para entregarla. */
export function ModalClave({ clave, nombre, onCerrar, extra }: { clave: string | null; nombre: string; onCerrar: () => void; extra?: ReactNode }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <Modal abierto={clave !== null} onCerrar={onCerrar} titulo="Contraseña provisional" ancho="max-w-md">
      <p className="text-[15px] text-texto-suave">
        Entrégale esta contraseña a <strong className="text-texto">{nombre}</strong>. Es provisional: al ingresar, creará la suya. No se vuelve a mostrar.
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-borde bg-fondo px-4 py-3">
        <code className="font-titulo text-xl font-bold tracking-wider">{clave}</code>
        <Boton
          variante="secundario"
          tamano="chico"
          onClick={() => {
            navigator.clipboard?.writeText(clave ?? "");
            setCopiada(true);
          }}
        >
          {copiada ? <Check size={15} /> : <Copy size={15} />} {copiada ? "Copiada" : "Copiar"}
        </Boton>
      </div>
      {extra}
      <div className="mt-6 flex justify-end">
        <Boton onClick={onCerrar}>Listo</Boton>
      </div>
    </Modal>
  );
}

/** Formulario en ventana para crear o editar un usuario de una empresa. */
export function ModalUsuario({
  abierto,
  onCerrar,
  empresaId,
  usuario,
  rolInicial = "colaborador",
  onListo,
}: {
  abierto: boolean;
  onCerrar: () => void;
  empresaId?: string;
  usuario?: { id: string } & Partial<Omit<DatosUsuario, "email" | "documento">> & { email?: string | null; documento?: string | null };
  rolInicial?: DatosUsuario["rol"];
  onListo: (claveTemporal: string | null, nombre: string) => void;
}) {
  const nuevo = !usuario;
  const [datos, setDatos] = useState<DatosUsuario>(usuarioVacio(rolInicial));
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Al abrir, parte de los datos del usuario (o de uno vacío).
  const [abiertoAntes, setAbiertoAntes] = useState(false);
  if (abierto !== abiertoAntes) {
    setAbiertoAntes(abierto);
    if (abierto) {
      setError("");
      setDatos(
        usuario
          ? { ...usuarioVacio(usuario.rol ?? rolInicial), ...usuario, email: usuario.email ?? "", documento: usuario.documento ?? "", clave: "", activo: usuario.activo ?? true }
          : usuarioVacio(rolInicial),
      );
    }
  }

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      if (nuevo) {
        const r = await api<{ claveTemporal?: string }>(`/plataforma/empresas/${empresaId}/usuarios`, { cuerpo: datos });
        onListo(r.claveTemporal ?? null, datos.nombre);
      } else {
        await api(`/plataforma/usuarios/${usuario.id}`, { metodo: "PUT", cuerpo: datos });
        onListo(null, datos.nombre);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const titulo = nuevo ? (datos.rol === "admin" ? "Nuevo administrador" : "Nuevo colaborador") : `Editar a ${usuario.nombre ?? ""}`;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={titulo} ancho="max-w-xl">
      <form onSubmit={guardar} className="space-y-5">
        <CamposUsuario datos={datos} onCambio={setDatos} nuevo={nuevo} />
        {error && <Aviso>{error}</Aviso>}
        <div className="flex justify-end gap-3">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={enviando}>
            {nuevo ? "Crear" : "Guardar"}
          </Boton>
        </div>
      </form>
    </Modal>
  );
}

/** Botones de editar, nueva contraseña y eliminar de un usuario, con sus ventanas. */
export function AccionesUsuario({
  usuario,
  onCambio,
}: {
  usuario: { id: string; nombre: string; rol: DatosUsuario["rol"]; email: string | null; documento: string | null; cargo: string; area: string; activo: boolean };
  onCambio: () => void;
}) {
  const [editar, setEditar] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [clave, setClave] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const nuevaClave = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await api<{ claveTemporal: string }>(`/plataforma/usuarios/${usuario.id}/clave`, { cuerpo: {} });
      setClave(r.claveTemporal);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  const eliminar = async () => {
    setOcupado(true);
    setError("");
    try {
      await api(`/plataforma/usuarios/${usuario.id}`, { metodo: "DELETE" });
      setBorrar(false);
      onCambio();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  const boton = "rounded-lg p-2 text-gris-oscuro transition-colors hover:bg-gris hover:text-texto";
  return (
    <div className="flex items-center justify-end gap-0.5">
      {error && !borrar && (
        <span className="mr-2 max-w-56 text-xs font-medium text-naranja-oscuro" role="alert">
          {error}
        </span>
      )}
      <button onClick={() => setEditar(true)} className={boton} aria-label={`Editar a ${usuario.nombre}`} title="Editar">
        <Pencil size={16} />
      </button>
      <button onClick={nuevaClave} disabled={ocupado} className={boton} aria-label={`Nueva contraseña para ${usuario.nombre}`} title="Generar contraseña provisional">
        <KeyRound size={16} />
      </button>
      <button onClick={() => setBorrar(true)} className={`${boton} hover:!bg-naranja-suave hover:!text-naranja-oscuro`} aria-label={`Eliminar a ${usuario.nombre}`} title="Eliminar">
        <Trash2 size={16} />
      </button>

      <ModalUsuario
        abierto={editar}
        onCerrar={() => setEditar(false)}
        usuario={usuario}
        onListo={() => {
          setEditar(false);
          onCambio();
        }}
      />
      <ModalClave clave={clave} nombre={usuario.nombre} onCerrar={() => setClave(null)} />
      <Confirmar
        abierto={borrar}
        titulo={`¿Eliminar a ${usuario.nombre}?`}
        texto={
          <>
            Se borran su usuario, su avance y sus resultados. No se puede deshacer.
            {usuario.rol === "colaborador" && " Si solo quieres que no entre, desactívalo desde Editar."}
            {error && (
              <span className="mt-3 block">
                <Aviso>{error}</Aviso>
              </span>
            )}
          </>
        }
        accion="Eliminar"
        cargando={ocupado}
        onConfirmar={eliminar}
        onCerrar={() => {
          setBorrar(false);
          setError("");
        }}
      />
    </div>
  );
}

export function InsigniaRol({ rol }: { rol: DatosUsuario["rol"] }) {
  return rol === "admin" ? <Insignia color="bg-navy/10 text-navy">Administrador</Insignia> : <Insignia>Colaborador</Insignia>;
}
