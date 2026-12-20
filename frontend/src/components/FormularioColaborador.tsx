"use client";

import { Check, Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, type Colaborador } from "@/lib/api";
import { useUsuario } from "./Sesion";
import { Aviso, Boton, Campo, Interruptor } from "./ui";

export function FormularioColaborador({
  colaborador,
  areas,
  onGuardado,
}: {
  colaborador: Colaborador | null;
  areas: string[];
  onGuardado: (r: { colaborador: Colaborador; claveTemporal?: string }) => void;
}) {
  const [datos, setDatos] = useState({
    nombre: colaborador?.nombre ?? "",
    documento: colaborador?.documento ?? "",
    email: colaborador?.email ?? "",
    cargo: colaborador?.cargo ?? "",
    area: colaborador?.area ?? "",
    activo: colaborador?.activo ?? true,
  });
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      if (colaborador) {
        const c = await api<Colaborador>(`/admin/colaboradores/${colaborador.id}`, { metodo: "PUT", cuerpo: datos });
        onGuardado({ colaborador: c });
      } else {
        onGuardado(await api<{ colaborador: Colaborador; claveTemporal?: string }>("/admin/colaboradores", { cuerpo: datos }));
      }
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2">
      <Campo className="sm:col-span-2" etiqueta="Nombre completo" required value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} />
      <Campo etiqueta="Número de documento" required value={datos.documento} onChange={(e) => setDatos({ ...datos, documento: e.target.value.replace(/[^0-9A-Za-z]/g, "") })} ayuda="Con él entra a la app" />
      <Campo etiqueta="Correo (opcional)" type="email" value={datos.email} onChange={(e) => setDatos({ ...datos, email: e.target.value })} ayuda="También podrá entrar con el correo" />
      <Campo etiqueta="Cargo" value={datos.cargo} onChange={(e) => setDatos({ ...datos, cargo: e.target.value })} placeholder="Operario" />
      <Campo etiqueta="Área" value={datos.area} onChange={(e) => setDatos({ ...datos, area: e.target.value })} placeholder="Obra Torre Norte" list="areas-existentes" />
      <datalist id="areas-existentes">
        {areas.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      {colaborador && (
        <div className="sm:col-span-2">
          <Interruptor
            activo={datos.activo}
            onCambio={(activo) => setDatos({ ...datos, activo })}
            etiqueta={datos.activo ? "Activo" : "Inactivo"}
            ayuda="Un colaborador inactivo no puede entrar ni ocupa cupo del plan; su historial se conserva."
          />
        </div>
      )}
      {!colaborador && (
        <p className="text-sm text-texto-suave sm:col-span-2">Al guardar se genera una contraseña provisional para entregársela. Al ingresar la primera vez, creará la suya.</p>
      )}
      {error && (
        <div className="sm:col-span-2">
          <Aviso>{error}</Aviso>
        </div>
      )}
      <div className="flex justify-end sm:col-span-2">
        <Boton type="submit" cargando={enviando}>
          {colaborador ? "Guardar cambios" : "Crear colaborador"}
        </Boton>
      </div>
    </form>
  );
}

/** Muestra los datos de ingreso para entregarlos al colaborador. Solo se ven una vez. */
export function ClaveEntregada({ nombre, documento, clave, onListo }: { nombre: string; documento: string; clave: string; onListo: () => void }) {
  const { usuario } = useUsuario();
  const [copiado, setCopiado] = useState(false);
  const texto = `Hola ${nombre.split(" ")[0]}, ya puedes estudiar en DiverLey desde la app o en la web.\nCódigo de la empresa: ${usuario.empresa.codigo}\nDocumento: ${documento}\nContraseña: ${clave}`;
  const copiar = async () => {
    await navigator.clipboard.writeText(texto).catch(() => {});
    setCopiado(true);
  };
  return (
    <div>
      <p className="text-texto-suave">
        Entrégale estos datos a <b className="text-texto">{nombre}</b>. La contraseña es provisional: al ingresar, creará la suya. No se vuelve a mostrar.
      </p>
      <dl className="mt-4 divide-y divide-gris rounded-2xl border border-borde">
        {[
          ["Código de la empresa", usuario.empresa.codigo],
          ["Documento", documento],
          ["Contraseña", clave],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between px-4 py-3">
            <dt className="text-sm text-texto-suave">{k}</dt>
            <dd className="font-titulo text-lg font-bold tracking-wider">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 flex justify-end gap-3">
        <Boton variante="secundario" onClick={copiar}>
          {copiado ? <Check size={18} /> : <Copy size={18} />} {copiado ? "Copiado" : "Copiar mensaje"}
        </Boton>
        <Boton onClick={onListo}>Listo</Boton>
      </div>
    </div>
  );
}
