"use client";

import { CalendarDays, CreditCard, FileText, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Planes } from "@/components/Planes";
import { Aviso, Barra, Boton, Cargando, Confirmar, Insignia, Modal, Tarjeta } from "@/components/ui";
import { api, type ConfigPagos, type Plan, type RespuestaPago, type Suscripcion } from "@/lib/api";
import { fechaCorta, pesos } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

const estados = {
  prueba: { texto: "Prueba gratis", color: "bg-dorado-suave text-dorado-oscuro" },
  activa: { texto: "Activa", color: "bg-verde-suave text-verde-oscuro" },
  cancelada: { texto: "No se renueva", color: "bg-naranja-suave text-naranja-oscuro" },
};

const coloresPago: Record<string, string> = {
  aprobado: "bg-verde-suave text-verde-oscuro",
  pendiente: "bg-dorado-suave text-dorado-oscuro",
  rechazado: "bg-naranja-suave text-naranja-oscuro",
  reembolsado: "bg-gris text-texto-suave",
};

type AvisoPago = { tipo: "error" | "exito" | "info"; texto: string };

function avisoDePago(estado: RespuestaPago["pagoEstado"], plan: string): AvisoPago | null {
  switch (estado) {
    case "aprobado":
      return { tipo: "exito", texto: `¡Pago aprobado! Tu plan ${plan} quedó activo.` };
    case "pendiente":
      return {
        tipo: "info",
        texto: "Tu pago está en proceso. Con PSE o efectivo puede tardar un poco: el plan se activa solo apenas Mercado Pago lo apruebe.",
      };
    case "rechazado":
      return { tipo: "error", texto: "El pago no fue aprobado. Puedes intentarlo de nuevo con otro medio de pago." };
    default:
      return null;
  }
}

export default function SuscripcionPagina() {
  const { datos: su, error, setDatos } = useDatos<Suscripcion>("/admin/suscripcion");
  const sitioPruebas = useDatos<ConfigPagos>("/pagos/config").datos?.sitioPruebas;
  const [cambiando, setCambiando] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [periodo, setPeriodo] = useState<"mensual" | "anual">("mensual");
  const [pagando, setPagando] = useState(false);
  const [cancelar, setCancelar] = useState(false);
  const [aviso, setAviso] = useState<AvisoPago | null>(null);

  // Al volver de Mercado Pago la dirección trae ?pago=<id>: se confirma con
  // el servidor, que lo consulta en Mercado Pago (no se confía en la URL).
  useEffect(() => {
    const pagoId = new URLSearchParams(window.location.search).get("pago");
    if (!pagoId) return;
    window.history.replaceState(null, "", window.location.pathname);
    const verificar =
      pagoId === "error"
        ? Promise.reject(new Error("No pudimos abrir la página de pago. Tu cuenta quedó en prueba gratis; puedes pagar desde aquí."))
        : api<RespuestaPago>(`/admin/pagos/${encodeURIComponent(pagoId)}/verificar`, { metodo: "POST" });
    verificar
      .then((r) => {
        setDatos(r);
        setAviso(avisoDePago(r.pagoEstado, r.plan.nombre));
      })
      .catch((e: Error) => setAviso({ tipo: "error", texto: e.message }));
  }, [setDatos]);

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!su) return <Cargando />;
  const est = su.vigente ? estados[su.estado] : { texto: "Vencida", color: "bg-naranja text-white" };

  const pagar = async () => {
    if (!plan) return;
    setPagando(true);
    setAviso(null);
    try {
      const r = await api<RespuestaPago>("/admin/suscripcion/pagar", { cuerpo: { planId: plan.id, periodo } });
      if (r.pagoUrl) {
        // Se paga en la página de Mercado Pago; al terminar vuelve aquí.
        window.location.assign(r.pagoUrl);
        return;
      }
      setDatos(r);
      setAviso(avisoDePago(r.pagoEstado, plan.nombre));
      setCambiando(false);
      setPlan(null);
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    }
    setPagando(false);
  };

  const confirmarCancelacion = async () => {
    setPagando(true);
    try {
      setDatos(await api<Suscripcion>("/admin/suscripcion/cancelar", { metodo: "POST" }));
      setCancelar(false);
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    } finally {
      setPagando(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Suscripción</h1>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <Tarjeta className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 bg-navy p-6 text-white">
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] text-menta uppercase">Tu plan</p>
            <p className="mt-1 font-titulo text-3xl font-bold">{su.plan.nombre}</p>
            <p className="text-white/80">
              {pesos(su.periodo === "anual" ? su.plan.precioAnual : su.plan.precioMensual)} {su.periodo === "anual" ? "al año" : "al mes"} + IVA
            </p>
          </div>
          <Insignia color={est.color}>{est.texto}</Insignia>
        </div>
        <div className="grid gap-6 p-6 md:grid-cols-2">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold">
              <Users size={18} className="text-verde" /> Colaboradores activos
            </p>
            <p className="mt-1 font-titulo text-2xl font-bold">
              {su.colaboradoresActivos} <span className="text-base text-texto-suave">de {su.plan.maxColaboradores}</span>
            </p>
            <div className="mt-2">
              <Barra valor={(su.colaboradoresActivos / su.plan.maxColaboradores) * 100} />
            </div>
          </div>
          <div>
            <p className="flex items-center gap-2 text-sm font-bold">
              <CalendarDays size={18} className="text-verde" /> {su.estado === "activa" && su.vigente ? "Se renueva el" : su.vigente ? "Termina el" : "Venció el"}
            </p>
            <p className="mt-1 font-titulo text-2xl font-bold">{fechaCorta(su.fin)}</p>
            {su.vigente && <p className="text-sm text-texto-suave">Quedan {su.diasRestantes} días</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 border-t border-gris p-6">
          <Boton onClick={() => setCambiando(true)}>
            <CreditCard size={18} /> {su.estado === "prueba" || !su.vigente ? "Activar plan" : "Renovar o cambiar plan"}
          </Boton>
          {su.estado === "activa" && su.vigente && (
            <Boton variante="secundario" onClick={() => setCancelar(true)}>
              Cancelar renovación
            </Boton>
          )}
        </div>
      </Tarjeta>

      <Tarjeta className="p-6">
        <h2 className="mb-4 text-lg">Historial de pagos</h2>
        {(su.pagos ?? []).length === 0 ? (
          <p className="text-sm text-texto-suave">Aún no hay pagos.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="py-2">Fecha</th>
                  <th className="py-2">Plan</th>
                  <th className="py-2">Valor</th>
                  <th className="py-2">Estado</th>
                  <th className="py-2">Referencia</th>
                  {su.cuentaCobro && <th className="py-2">Cuenta de cobro</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gris">
                {(su.pagos ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5">{fechaCorta(p.creado)}</td>
                    <td className="py-2.5">
                      {su.planes?.find((x) => x.id === p.planId)?.nombre ?? p.planId} ({p.periodo})
                    </td>
                    <td className="py-2.5 font-bold">{pesos(p.valor)}</td>
                    <td className="py-2.5">
                      <span title={p.detalle || undefined} className="inline-flex gap-1">
                        <Insignia color={coloresPago[p.estado] ?? coloresPago.rechazado}>{p.estado}</Insignia>
                        {p.prueba && <Insignia color="bg-casco text-navy">prueba</Insignia>}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono text-xs text-texto-suave">{p.idProveedor || p.referencia}</td>
                    {su.cuentaCobro && (
                      <td className="py-2.5">
                        {(p.numeroCobro != null || (p.prueba && p.estado === "aprobado")) && (
                          <a
                            href={`/api/admin/pagos/${p.id}/cuenta-cobro`}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex items-center gap-1.5 font-bold text-verde hover:text-verde-oscuro"
                          >
                            <FileText size={16} /> {p.numeroCobro != null ? `N.º ${String(p.numeroCobro).padStart(4, "0")}` : "Prueba"}
                          </a>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      <Modal abierto={cambiando} onCerrar={() => setCambiando(false)} titulo="Elige tu plan" ancho="max-w-5xl">
        <Planes elegido={plan?.id ?? su.plan.id} onElegir={setPlan} periodo={periodo} onPeriodo={setPeriodo} />
        <div className="mt-6">
          {su.pasarela === "mercadopago" ? (
            <Aviso tipo="info">
              Te llevamos a Mercado Pago para pagar con tarjeta, PSE o efectivo. Tu plan se activa apenas se apruebe el pago.
              {sitioPruebas && " Sitio de pruebas: paga con el comprador y las tarjetas de prueba de Mercado Pago. No se cobra nada."}
            </Aviso>
          ) : (
            <Aviso tipo="info">Pasarela de pago en modo de prueba: el cobro se aprueba sin pedir tarjeta.</Aviso>
          )}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
          {plan && (
            <p className="text-sm text-texto-suave">
              Total: <b className="text-texto">{pesos(periodo === "anual" ? plan.precioAnual : plan.precioMensual)}</b> + IVA
            </p>
          )}
          <Boton onClick={pagar} disabled={!plan} cargando={pagando}>
            {su.pasarela === "mercadopago" ? "Ir a pagar" : "Pagar"}
          </Boton>
        </div>
      </Modal>

      <Confirmar
        abierto={cancelar}
        titulo="Cancelar la renovación"
        texto={`Tu plan sigue funcionando hasta el ${fechaCorta(su.fin)}. Después, tus colaboradores no podrán estudiar hasta que lo renueves.`}
        accion="Cancelar renovación"
        cargando={pagando}
        onConfirmar={confirmarCancelacion}
        onCerrar={() => setCancelar(false)}
      />
    </div>
  );
}
