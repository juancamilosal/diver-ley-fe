"use client";

import { Award, BookOpen, Flame, LogOut, Star, Target, Trophy } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { salir } from "@/components/Sesion";
import { Aviso, Avatar, Barra, Boton, Campo, Cargando, Insignia, Modal, Tarjeta } from "@/components/ui";
import { api, type Perfil } from "@/lib/api";
import { fechaCorta, fechaHora } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

export default function PerfilPagina() {
  const { datos: p, error } = useDatos<Perfil>("/app/perfil");
  const [certificado, setCertificado] = useState<Perfil["certificados"][number] | null>(null);
  const [clave, setClave] = useState({ actual: "", nueva: "" });
  const [avisoClave, setAvisoClave] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!p) return <Cargando />;
  const u = p.usuario;

  const cambiarClave = async (e: FormEvent) => {
    e.preventDefault();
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
      <div className="flex items-center gap-4">
        <Avatar nombre={u.nombre} tamano={72} color="bg-verde" />
        <div>
          <h1 className="text-2xl">{u.nombre}</h1>
          <p className="text-texto-suave">{[u.cargo, u.area].filter(Boolean).join(" · ")}</p>
          <p className="text-sm text-texto-suave">{u.empresa.razonSocial}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { i: <Flame size={22} fill="currentColor" />, v: p.progreso.racha, t: "días de racha", c: "text-naranja" },
          { i: <Star size={22} fill="currentColor" />, v: p.progreso.xp, t: "XP en total", c: "text-dorado" },
          { i: <Target size={22} />, v: `${p.precision} %`, t: "precisión", c: "text-verde" },
          { i: <Trophy size={22} />, v: p.posicion ? `${p.posicion}.º` : "—", t: `de ${p.participantes} en la liga`, c: "text-navy" },
        ].map((x) => (
          <Tarjeta key={x.t} className="p-4">
            <div className={`flex items-center gap-1.5 font-titulo text-2xl font-bold ${x.c}`}>
              {x.i} {x.v}
            </div>
            <p className="text-sm text-texto-suave">{x.t}</p>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta className="p-6">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-lg">Tu avance</h2>
          <span className="text-sm text-texto-suave">
            {p.progreso.leccionesCompletadas} de {p.progreso.totalLecciones} lecciones · {p.practicas} lecciones hechas
          </span>
        </div>
        <ul className="space-y-4">
          {(p.temas ?? []).map((t) => (
            <li key={t.id}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-bold">
                  <BookOpen size={16} className="text-verde" /> {t.titulo}
                </span>
                <span className="shrink-0 text-texto-suave">
                  {t.completadas}/{t.total}
                </span>
              </div>
              <Barra valor={t.total ? (t.completadas / t.total) * 100 : 0} alto="h-2.5" />
            </li>
          ))}
        </ul>
      </Tarjeta>

      <Tarjeta className="p-6">
        <h2 className="mb-4 text-lg">Certificados</h2>
        {p.certificados.length === 0 ? (
          <p className="text-sm text-texto-suave">Completa todas las lecciones de un tema para ganar su certificado.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {p.certificados.map((c) => (
              <button key={c.temaId} onClick={() => setCertificado(c)} className="flex items-center gap-3 rounded-2xl border-2 border-dorado/50 bg-dorado-suave p-3 text-left hover:border-dorado">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-dorado text-white">
                  <Award size={26} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-bold">{c.titulo}</span>
                  <span className="block text-xs text-texto-suave">{fechaCorta(c.fecha)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Tarjeta>

      <Tarjeta className="p-6">
        <h2 className="mb-4 text-lg">Calificaciones</h2>
        {p.calificaciones.length === 0 ? (
          <p className="text-sm text-texto-suave">Aún no has presentado evaluaciones.</p>
        ) : (
          <ul className="divide-y-2 divide-gris">
            {p.calificaciones.map((i) => (
              <li key={i.id}>
                <Link href={i.fin ? `/app/intentos/${i.id}` : `/app/evaluacion/${i.evaluacionId}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{i.evaluacion}</p>
                    <p className="text-xs text-texto-suave">{i.fin ? fechaHora(i.fin) : "En curso"}</p>
                  </div>
                  {i.fin && (
                    <>
                      <Insignia color={i.aprobado ? "bg-verde-suave text-verde-oscuro" : "bg-naranja-suave text-naranja-oscuro"}>{i.aprobado ? "Aprobada" : "No aprobada"}</Insignia>
                      <span className="w-14 text-right font-titulo text-xl font-bold">{i.puntaje} %</span>
                    </>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta className="p-6">
        <form onSubmit={cambiarClave} className="grid gap-4 sm:grid-cols-2">
          <h2 className="text-lg sm:col-span-2">Cambiar contraseña</h2>
          <Campo etiqueta="Contraseña actual" type="password" required value={clave.actual} onChange={(e) => setClave({ ...clave, actual: e.target.value })} autoComplete="current-password" />
          <Campo etiqueta="Contraseña nueva" type="password" required minLength={8} value={clave.nueva} onChange={(e) => setClave({ ...clave, nueva: e.target.value })} autoComplete="new-password" />
          {avisoClave && (
            <div className="sm:col-span-2">
              <Aviso tipo={avisoClave.tipo}>{avisoClave.texto}</Aviso>
            </div>
          )}
          <div className="flex justify-between sm:col-span-2">
            <Boton type="button" variante="secundario" onClick={salir}>
              <LogOut size={18} /> Salir
            </Boton>
            <Boton type="submit">Guardar</Boton>
          </div>
        </form>
      </Tarjeta>

      <Modal abierto={certificado !== null} onCerrar={() => setCertificado(null)} titulo="Certificado" ancho="max-w-xl">
        {certificado && (
          <div className="rounded-2xl border-4 border-double border-dorado bg-dorado-suave/40 p-8 text-center">
            <Award size={56} className="mx-auto text-dorado" />
            <p className="mt-3 text-xs font-extrabold tracking-[0.2em] text-texto-suave uppercase">Certificado de capacitación</p>
            <p className="mt-4 text-sm text-texto-suave">Se certifica que</p>
            <p className="font-titulo text-2xl font-bold">{u.nombre}</p>
            <p className="text-sm text-texto-suave">
              {u.documento && `CC ${u.documento} · `}
              {u.cargo}
            </p>
            <p className="mt-4 text-sm text-texto-suave">completó el tema</p>
            <p className="font-titulo text-xl font-bold text-verde">{certificado.titulo}</p>
            {certificado.norma && <p className="text-sm">{certificado.norma}</p>}
            <p className="mt-6 text-sm text-texto-suave">
              {u.empresa.razonSocial} · {fechaCorta(certificado.fecha)}
            </p>
            <p className="mt-1 text-xs text-gris-oscuro">Diver_Ley</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
