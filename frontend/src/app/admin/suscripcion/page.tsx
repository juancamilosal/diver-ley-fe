"use client";

import { CalendarDays, CreditCard, Users } from "lucide-react";
import { useState } from "react";
import { Planes } from "@/components/Planes";
import { Aviso, Barra, Boton, Cargando, Confirmar, Insignia, Modal, Tarjeta } from "@/components/ui";
import { api, type Plan, type Suscripcion } from "@/lib/api";
import { fechaCorta, pesos } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

const estados = {
  prueba: { texto: "Prueba gratis", color: "bg-dorado-suave text-dorado-oscuro" },
  activa: { texto: "Activa", color: "bg-verde-suave text-verde-oscuro" },
  cancelada: { texto: "No se renueva", color: "bg-naranja-suave text-naranja-oscuro" },
};

export default function SuscripcionPagina() {
  const { datos: su, error, setDatos } = useDatos<Suscripcion>("/admin/suscripcion");
  const [cambiando, setCambiando] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [periodo, setPeriodo] = useState<"mensual" | "anual">("mensual");
  const [pagando, setPagando] = useState(false);
  const [cancelar, setCancelar] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!su) return <Cargando />;
  const est = su.vigente ? estados[su.estado] : { texto: "Vencida", color: "bg-naranja text-white" };

  const pagar = async () => {
    if (!plan) return;
    setPagando(true);
    setAviso(null);
    try {
      setDatos(await api<Suscripcion>("/admin/suscripcion/pagar", { cuerpo: { planId: plan.id, periodo } }));
      setAviso({ tipo: "exito", texto: `Pago aprobado. Tu plan ${plan.nombre} quedó activo.` });
      setCambiando(false);
      setPlan(null);
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    } finally {
      setPagando(false);
    }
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
            <p className="text-xs font-extrabold tracking-[0.12em] text-menta uppercase">Tu plan</p>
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
        <div className="flex flex-wrap gap-3 border-t-2 border-gris p-6">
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
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="py-2">Fecha</th>
                  <th className="py-2">Plan</th>
                  <th className="py-2">Valor</th>
                  <th className="py-2">Estado</th>
                  <th className="py-2">Referencia</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-gris">
                {(su.pagos ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5">{fechaCorta(p.creado)}</td>
                    <td className="py-2.5">
                      {su.planes?.find((x) => x.id === p.planId)?.nombre ?? p.planId} ({p.periodo})
                    </td>
                    <td className="py-2.5 font-bold">{pesos(p.valor)}</td>
                    <td className="py-2.5">
                      <Insignia color={p.estado === "aprobado" ? "bg-verde-suave text-verde-oscuro" : "bg-naranja-suave text-naranja-oscuro"}>{p.estado}</Insignia>
                    </td>
                    <td className="py-2.5 font-mono text-xs text-texto-suave">{p.referencia}</td>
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
          <Aviso tipo="info">Pasarela de pago en modo de prueba: el cobro se aprueba sin pedir tarjeta.</Aviso>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
          {plan && (
            <p className="text-sm text-texto-suave">
              Total: <b className="text-texto">{pesos(periodo === "anual" ? plan.precioAnual : plan.precioMensual)}</b> + IVA
            </p>
          )}
          <Boton onClick={pagar} disabled={!plan} cargando={pagando}>
            Pagar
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
