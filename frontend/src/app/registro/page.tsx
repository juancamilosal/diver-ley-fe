"use client";

import { ArrowLeft, Building2, Check, CreditCard, Gift, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Planes } from "@/components/Planes";
import { Aviso, Boton, BotonLink, Campo, CampoNIT, Logo, Mascota, Selector, Tarjeta } from "@/components/ui";
import { api, type ConfigPagos, type Plan, type Usuario } from "@/lib/api";
import { pesos } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";
import { useParametro } from "@/lib/useParametro";

const sectores = [
  "Construcción",
  "Manufactura",
  "Minería y energía",
  "Petróleo y gas",
  "Transporte y logística",
  "Salud",
  "Servicios",
  "Comercio",
  "Agroindustria",
  "Otro",
];
const tamanos = ["1 a 10", "11 a 50", "51 a 200", "201 a 500", "Más de 500"];

const pasos = [
  { t: "Empresa", i: Building2 },
  { t: "Administrador", i: User },
  { t: "Plan y pago", i: CreditCard },
];

export default function Registro() {
  const router = useRouter();
  const [paso, setPaso] = useState(0);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [empresa, setEmpresa] = useState({
    razonSocial: "",
    nit: "",
    sector: sectores[0],
    ciudad: "",
    direccion: "",
    telefono: "",
    numEmpleados: tamanos[1],
  });
  const [admin, setAdmin] = useState({ nombre: "", cargo: "", email: "", clave: "", confirmar: "" });
  const [plan, setPlan] = useState<Plan | null>(null);
  const planInicial = useParametro("plan") ?? undefined;
  const [periodo, setPeriodo] = useState<"mensual" | "anual">("mensual");
  const [pagarAhora, setPagarAhora] = useState(false);
  const config = useDatos<ConfigPagos>("/pagos/config").datos;
  const pasarela = config?.pasarela;

  const siguiente = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (paso === 0) {
      if (!/^[0-9]{9}$/.test(empresa.nit)) {
        setError("El NIT debe tener 9 números, sin dígito de verificación (900123456).");
        return;
      }
    }
    if (paso === 1) {
      if (admin.clave.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
      if (admin.clave !== admin.confirmar) return setError("Las contraseñas no coinciden.");
    }
    setPaso(paso + 1);
  };

  const registrar = async () => {
    const elegido = plan?.id ?? planInicial;
    if (!elegido) return setError("Elige un plan para continuar.");
    setError("");
    setEnviando(true);
    try {
      const r = await api<{ usuario: Usuario; pagoUrl?: string; pagoError?: string }>("/registro", {
        cuerpo: {
          empresa,
          admin: { nombre: admin.nombre, cargo: admin.cargo, email: admin.email, clave: admin.clave },
          planId: elegido,
          periodo,
          pagarAhora,
        },
      });
      if (r.pagoUrl) {
        // La cuenta ya quedó creada en prueba; el plan se activa al aprobarse el pago.
        window.location.assign(r.pagoUrl);
        return;
      }
      router.push(r.pagoError ? "/admin/suscripcion?pago=error" : "/admin?bienvenida=1");
    } catch (e) {
      setError((e as Error).message);
      setEnviando(false);
    }
  };

  const planElegido = plan?.id ?? planInicial;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-borde bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label="Inicio">
            <Logo tamano={34} conTexto />
          </Link>
          <p className="text-sm text-texto-suave">
            ¿Ya tienes cuenta?{" "}
            <Link href="/ingresar" className="font-semibold text-verde hover:underline">
              Ingresar
            </Link>
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-10 pb-16">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-verde uppercase">Paso {paso + 1} de 3</p>
            <h1 className="mt-2 text-3xl">Suscribe tu empresa</h1>
            <p className="mt-1.5 text-texto-suave">En tres pasos tu equipo empieza a estudiar. 14 días gratis, sin tarjeta.</p>
          </div>
          <Mascota pose={(["portatil", "tableta", "celebra"] as const)[paso] ?? "portatil"} alto={120} className="-mb-2 hidden sm:block" />
        </div>

        {/* Pasos */}
        <ol className="mt-8 mb-8 grid grid-cols-3 gap-3">
          {pasos.map((p, i) => (
            <li key={p.t}>
              <span className={`block h-1 rounded-full ${i <= paso ? "bg-verde" : "bg-borde"}`} />
              <span className="mt-3 flex items-center gap-2.5">
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    i < paso ? "bg-verde text-white" : i === paso ? "bg-navy text-white" : "border border-borde bg-white text-gris-oscuro"
                  }`}
                >
                  {i < paso ? <Check size={14} strokeWidth={3} /> : i + 1}
                </span>
                <span className={`hidden text-sm sm:block ${i === paso ? "font-semibold text-texto" : "font-medium text-texto-suave"}`}>{p.t}</span>
              </span>
            </li>
          ))}
        </ol>

        {error && (
          <div className="mb-6">
            <Aviso>{error}</Aviso>
          </div>
        )}

        {paso === 0 && (
          <Tarjeta className="aparecer p-6 md:p-8">
            <form onSubmit={siguiente} className="grid gap-5 md:grid-cols-2">
              <h2 className="text-lg md:col-span-2">Datos de la empresa</h2>
              <Campo className="md:col-span-2" etiqueta="Razón social" required value={empresa.razonSocial} onChange={(e) => setEmpresa({ ...empresa, razonSocial: e.target.value })} placeholder="Constructora Andina S.A.S." autoComplete="organization" />
              <CampoNIT valor={empresa.nit} onValor={(nit) => setEmpresa({ ...empresa, nit })} />
              <Selector etiqueta="Sector" value={empresa.sector} onChange={(e) => setEmpresa({ ...empresa, sector: e.target.value })} opciones={sectores.map((s) => ({ valor: s, texto: s }))} />
              <Campo etiqueta="Ciudad" required value={empresa.ciudad} onChange={(e) => setEmpresa({ ...empresa, ciudad: e.target.value })} placeholder="Bogotá" />
              <Campo etiqueta="Dirección" value={empresa.direccion} onChange={(e) => setEmpresa({ ...empresa, direccion: e.target.value })} placeholder="Cra. 7 # 71-21" autoComplete="street-address" />
              <Campo etiqueta="Teléfono" required type="tel" value={empresa.telefono} onChange={(e) => setEmpresa({ ...empresa, telefono: e.target.value })} placeholder="601 555 0123" autoComplete="tel" />
              <Selector etiqueta="Número de empleados" value={empresa.numEmpleados} onChange={(e) => setEmpresa({ ...empresa, numEmpleados: e.target.value })} opciones={tamanos.map((s) => ({ valor: s, texto: s }))} />
              <div className="flex justify-between md:col-span-2">
                <BotonLink href="/" variante="secundario">
                  <ArrowLeft size={18} /> Regresar
                </BotonLink>
                <Boton type="submit">Continuar</Boton>
              </div>
            </form>
          </Tarjeta>
        )}

        {paso === 1 && (
          <Tarjeta className="aparecer p-6 md:p-8">
            <form onSubmit={siguiente} className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <h2 className="text-lg">Administrador de la cuenta</h2>
                <p className="mt-1 text-sm text-texto-suave">Es quien maneja la suscripción, crea a los colaboradores, los temas y las evaluaciones.</p>
              </div>
              <Campo etiqueta="Nombre completo" required value={admin.nombre} onChange={(e) => setAdmin({ ...admin, nombre: e.target.value })} autoComplete="name" />
              <Campo etiqueta="Cargo" value={admin.cargo} onChange={(e) => setAdmin({ ...admin, cargo: e.target.value })} placeholder="Líder HSEQ" autoComplete="organization-title" />
              <Campo className="md:col-span-2" etiqueta="Correo" type="email" required value={admin.email} onChange={(e) => setAdmin({ ...admin, email: e.target.value })} autoComplete="email" ayuda="Con este correo vas a ingresar." />
              <Campo etiqueta="Contraseña" type="password" required minLength={8} value={admin.clave} onChange={(e) => setAdmin({ ...admin, clave: e.target.value })} autoComplete="new-password" ayuda="Mínimo 8 caracteres" />
              <Campo etiqueta="Confirmar contraseña" type="password" required value={admin.confirmar} onChange={(e) => setAdmin({ ...admin, confirmar: e.target.value })} autoComplete="new-password" />
              <div className="flex justify-between md:col-span-2">
                <Boton type="button" variante="secundario" onClick={() => setPaso(0)}>
                  <ArrowLeft size={18} /> Atrás
                </Boton>
                <Boton type="submit">Continuar</Boton>
              </div>
            </form>
          </Tarjeta>
        )}

        {paso === 2 && (
          <div className="aparecer">
            <Planes elegido={planElegido} onElegir={setPlan} periodo={periodo} onPeriodo={setPeriodo} />

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setPagarAhora(false)}
                className={`rounded-2xl border bg-white p-5 text-left shadow-tarjeta transition ${!pagarAhora ? "border-verde ring-4 ring-verde/10" : "border-borde hover:border-gris-oscuro/40"}`}
              >
                <Gift className="mb-2 text-verde" />
                <p className="font-titulo font-bold">Empezar la prueba gratis</p>
                <p className="text-sm text-texto-suave">14 días con todo el plan. Pagas desde el panel cuando decidas seguir.</p>
              </button>
              <button
                type="button"
                onClick={() => setPagarAhora(true)}
                className={`rounded-2xl border bg-white p-5 text-left shadow-tarjeta transition ${pagarAhora ? "border-verde ring-4 ring-verde/10" : "border-borde hover:border-gris-oscuro/40"}`}
              >
                <CreditCard className="mb-2 text-navy" />
                <p className="font-titulo font-bold">Pagar ahora</p>
                <p className="text-sm text-texto-suave">
                  {plan ? `${pesos(periodo === "anual" ? plan.precioAnual : plan.precioMensual)} + IVA, ${periodo === "anual" ? "un año" : "un mes"}.` : "Activa el plan de una vez."}
                </p>
              </button>
            </div>
            {pagarAhora && (
              <div className="mt-4">
                <Aviso tipo="info">
                  {pasarela === "mercadopago"
                    ? "Creamos tu cuenta y te llevamos a Mercado Pago para pagar con tarjeta, PSE o efectivo. Mientras se aprueba el pago, tu cuenta queda en prueba gratis."
                    : "Pasarela de pago en modo de prueba: el cobro se aprueba sin pedir tarjeta."}
                  {config?.sitioPruebas && pasarela === "mercadopago" && " Sitio de pruebas: paga con el comprador y las tarjetas de prueba de Mercado Pago. No se cobra nada."}
                </Aviso>
              </div>
            )}

            <div className="mt-8 flex justify-between">
              <Boton type="button" variante="secundario" onClick={() => setPaso(1)}>
                <ArrowLeft size={18} /> Atrás
              </Boton>
              <Boton type="button" tamano="grande" onClick={registrar} cargando={enviando} disabled={!planElegido}>
                {pagarAhora ? "Pagar y crear cuenta" : "Crear cuenta"}
              </Boton>
            </div>
            <p className="mt-4 text-right text-xs text-texto-suave">
              Al crear la cuenta aceptas el tratamiento de datos personales según la Ley 1581 de 2012.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
