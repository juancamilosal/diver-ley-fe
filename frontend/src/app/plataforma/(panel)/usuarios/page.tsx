"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AccionesUsuario, InsigniaRol, ModalClave, ModalUsuario } from "@/components/Plataforma";
import { Aviso, Boton, Cargando, Insignia, Modal, Selector, Tarjeta } from "@/components/ui";
import { haceCuanto } from "@/lib/formato";
import type { EmpresaPlataforma, UsuarioPlataforma } from "@/lib/plataforma";
import { useDatos } from "@/lib/useDatos";

export default function UsuariosPlataforma() {
  const [buscar, setBuscar] = useState("");
  const [consulta, setConsulta] = useState("");
  const [rol, setRol] = useState("");
  // Espera a que se deje de escribir para buscar en el servidor.
  useEffect(() => {
    const t = setTimeout(() => setConsulta(buscar.trim()), 300);
    return () => clearTimeout(t);
  }, [buscar]);
  const { datos, error, recargar } = useDatos<UsuarioPlataforma[]>(`/plataforma/usuarios?q=${encodeURIComponent(consulta)}&rol=${rol}`);
  const empresas = useDatos<EmpresaPlataforma[]>("/plataforma/empresas").datos;
  const [elegir, setElegir] = useState(false);
  const [empresaId, setEmpresaId] = useState("");
  const [crear, setCrear] = useState(false);
  const [clave, setClave] = useState<{ clave: string; nombre: string } | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">Usuarios</h1>
          <p className="mt-1 text-texto-suave">Administradores y colaboradores de todas las empresas.</p>
        </div>
        <Boton
          onClick={() => {
            setEmpresaId(empresas?.[0]?.id ?? "");
            setElegir(true);
          }}
          disabled={!empresas?.length}
        >
          <Plus size={18} /> Nuevo usuario
        </Boton>
      </div>

      <Tarjeta className="overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b border-gris p-4">
          <label className="relative min-w-60 flex-1">
            <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-gris-oscuro" />
            <input
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Buscar por nombre, correo, documento o empresa"
              aria-label="Buscar usuarios"
              className="h-11 w-full rounded-2xl border border-borde pr-3 pl-10 outline-none focus:border-verde"
            />
          </label>
          <select value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Filtrar por rol" className="h-11 rounded-2xl border border-borde bg-white px-3 outline-none focus:border-verde">
            <option value="">Todos los roles</option>
            <option value="admin">Administradores</option>
            <option value="colaborador">Colaboradores</option>
          </select>
        </div>
        {error ? (
          <div className="p-4">
            <Aviso>{error.message}</Aviso>
          </div>
        ) : !datos ? (
          <Cargando />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="px-5 py-3">Usuario</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Cargo y área</th>
                  <th className="px-4 py-3">Última práctica</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gris">
                {datos.map((u) => (
                  <tr key={u.id} className={u.activo ? "" : "opacity-55"}>
                    <td className="px-5 py-3">
                      <p className="font-semibold">
                        {u.nombre} {!u.activo && <Insignia>Inactivo</Insignia>}
                      </p>
                      <p className="text-xs text-texto-suave">{[u.email, u.documento && `Doc. ${u.documento}`].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="px-4 py-3">
                      <InsigniaRol rol={u.rol} />
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/plataforma/empresas/${u.empresaId}`} className="font-medium hover:underline">
                        {u.empresa}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {u.cargo || "—"}
                      <p className="text-xs text-texto-suave">{u.area}</p>
                    </td>
                    <td className="px-4 py-3 text-texto-suave">{u.rol === "colaborador" ? haceCuanto(u.ultimaPractica) : "—"}</td>
                    <td className="px-4 py-3">
                      <AccionesUsuario usuario={u} onCambio={recargar} />
                    </td>
                  </tr>
                ))}
                {datos.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-texto-suave">
                      No hay usuarios que coincidan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {datos.length === 500 && <p className="border-t border-gris px-5 py-3 text-xs text-texto-suave">Se muestran los primeros 500. Busca para encontrar a alguien en particular.</p>}
          </div>
        )}
      </Tarjeta>

      <Modal abierto={elegir} onCerrar={() => setElegir(false)} titulo="¿En qué empresa?" ancho="max-w-md">
        <Selector etiqueta="Empresa" value={empresaId} onChange={(e) => setEmpresaId(e.target.value)} opciones={(empresas ?? []).map((e) => ({ valor: e.id, texto: e.razonSocial }))} />
        <div className="mt-6 flex justify-end gap-3">
          <Boton variante="secundario" onClick={() => setElegir(false)}>
            Cancelar
          </Boton>
          <Boton
            onClick={() => {
              setElegir(false);
              setCrear(true);
            }}
            disabled={!empresaId}
          >
            Seguir
          </Boton>
        </div>
      </Modal>
      <ModalUsuario
        abierto={crear}
        onCerrar={() => setCrear(false)}
        empresaId={empresaId}
        onListo={(claveTemporal, nombre) => {
          setCrear(false);
          recargar();
          if (claveTemporal) setClave({ clave: claveTemporal, nombre });
        }}
      />
      <ModalClave clave={clave?.clave ?? null} nombre={clave?.nombre ?? ""} onCerrar={() => setClave(null)} />
    </div>
  );
}
