"use client";

import { useState, type FormEvent } from "react";
import { useUsuario } from "@/components/Sesion";
import { Aviso, Boton, Campo, Cargando, Tarjeta } from "@/components/ui";
import { api, type Empresa } from "@/lib/api";
import { fechaCorta } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

export default function EmpresaPagina() {
  const { recargar } = useUsuario();
  const { datos: e, setDatos: setE, error } = useDatos<Empresa>("/admin/empresa");
  const [aviso, setAviso] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [clave, setClave] = useState({ actual: "", nueva: "" });
  const [avisoClave, setAvisoClave] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!e) return <Cargando />;

  const guardar = async (ev: FormEvent) => {
    ev.preventDefault();
    setGuardando(true);
    setAviso(null);
    try {
      setE(await api<Empresa>("/admin/empresa", { metodo: "PUT", cuerpo: e }));
      setAviso({ tipo: "exito", texto: "Datos guardados." });
      recargar();
    } catch (err) {
      setAviso({ tipo: "error", texto: (err as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  const cambiarClave = async (ev: FormEvent) => {
    ev.preventDefault();
    setAvisoClave(null);
    try {
      await api("/yo/clave", { metodo: "PUT", cuerpo: clave });
      setClave({ actual: "", nueva: "" });
      setAvisoClave({ tipo: "exito", texto: "Contraseña actualizada." });
    } catch (err) {
      setAvisoClave({ tipo: "error", texto: (err as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Empresa</h1>

      <Tarjeta className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-sm font-bold">Código de ingreso de tus colaboradores</p>
          <p className="text-sm text-texto-suave">Lo escriben en la app junto con su documento y contraseña.</p>
        </div>
        <p className="rounded-2xl border-2 border-dashed border-verde bg-verde-suave px-6 py-2 font-titulo text-3xl font-bold tracking-[0.25em] text-verde-oscuro">{e.codigo}</p>
      </Tarjeta>

      <Tarjeta className="p-6">
        <form onSubmit={guardar} className="grid gap-4 md:grid-cols-2">
          <h2 className="text-lg md:col-span-2">Datos de la empresa</h2>
          <Campo className="md:col-span-2" etiqueta="Razón social" required value={e.razonSocial} onChange={(x) => setE({ ...e, razonSocial: x.target.value })} />
          <Campo etiqueta="NIT" required value={e.nit} onChange={(x) => setE({ ...e, nit: x.target.value })} />
          <Campo etiqueta="Sector" value={e.sector} onChange={(x) => setE({ ...e, sector: x.target.value })} />
          <Campo etiqueta="Ciudad" required value={e.ciudad} onChange={(x) => setE({ ...e, ciudad: x.target.value })} />
          <Campo etiqueta="Dirección" value={e.direccion} onChange={(x) => setE({ ...e, direccion: x.target.value })} />
          <Campo etiqueta="Teléfono" required value={e.telefono} onChange={(x) => setE({ ...e, telefono: x.target.value })} />
          <Campo etiqueta="Número de empleados" value={e.numEmpleados} onChange={(x) => setE({ ...e, numEmpleados: x.target.value })} />
          {aviso && (
            <div className="md:col-span-2">
              <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>
            </div>
          )}
          <div className="flex items-center justify-between md:col-span-2">
            <p className="text-xs text-texto-suave">Registrada el {fechaCorta(e.creada)}</p>
            <Boton type="submit" cargando={guardando}>
              Guardar
            </Boton>
          </div>
        </form>
      </Tarjeta>

      <Tarjeta className="p-6">
        <form onSubmit={cambiarClave} className="grid gap-4 md:grid-cols-2">
          <h2 className="text-lg md:col-span-2">Tu contraseña</h2>
          <Campo etiqueta="Contraseña actual" type="password" required value={clave.actual} onChange={(x) => setClave({ ...clave, actual: x.target.value })} autoComplete="current-password" />
          <Campo etiqueta="Contraseña nueva" type="password" required minLength={8} value={clave.nueva} onChange={(x) => setClave({ ...clave, nueva: x.target.value })} autoComplete="new-password" />
          {avisoClave && (
            <div className="md:col-span-2">
              <Aviso tipo={avisoClave.tipo}>{avisoClave.texto}</Aviso>
            </div>
          )}
          <div className="flex justify-end md:col-span-2">
            <Boton type="submit" variante="secundario">
              Cambiar contraseña
            </Boton>
          </div>
        </form>
      </Tarjeta>
    </div>
  );
}
