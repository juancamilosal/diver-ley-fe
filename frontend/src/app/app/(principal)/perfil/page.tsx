"use client";

import { Award, BookOpen, Flame, LogOut, Star, Target, Trophy } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { salir } from "@/components/Sesion";
import { BotonInstalar, useInstalacion } from "@/components/Instalar";
import { Aviso, Avatar, Barra, Boton, Campo, Cargando, Insignia, Mascota, Modal, Tarjeta } from "@/components/ui";
import { api, type Perfil } from "@/lib/api";
import { fechaCorta, fechaHora } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

export default function PerfilPagina() {
  const { datos: p, error } = useDatos<Perfil>("/app/perfil");
  const instalacion = useInstalacion();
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
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-navy-claro p-5 text-white shadow-elevada">
        <div className="absolute -top-16 -right-10 size-48 rounded-full bg-verde-vivo/30 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <span className="rounded-full ring-4 ring-white/15">
            <Avatar nombre={u.nombre} tamano={68} color="bg-verde" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[22px] leading-tight text-white">{u.nombre}</h1>
            <p className="mt-0.5 text-sm text-white/75">{[u.cargo, u.area].filter(Boolean).join(" · ")}</p>
            <p className="text-sm text-white/55">{u.empresa.razonSocial}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { i: <Flame size={22} fill="currentColor" />, v: p.progreso.racha, t: "días de racha", c: "text-naranja", f: "bg-naranja-suave" },
          { i: <Star size={22} fill="currentColor" />, v: p.progreso.xp, t: "XP en total", c: "text-dorado", f: "bg-dorado-suave" },
          { i: <Target size={22} />, v: `${p.precision} %`, t: "precisión", c: "text-verde", f: "bg-verde-suave" },
          { i: <Trophy size={22} />, v: p.posicion ? `${p.posicion}.º` : "—", t: `de ${p.participantes} en la liga`, c: "text-navy", f: "bg-gris" },
        ].map((x) => (
          <Tarjeta key={x.t} className="p-4">
            <span className={`flex size-10 items-center justify-center rounded-xl ${x.f} ${x.c}`}>{x.i}</span>
            <p className="mt-3 font-titulo text-2xl leading-none font-bold">{x.v}</p>
            <p className="mt-1 text-sm text-texto-suave">{x.t}</p>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta className="p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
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
              <button key={c.temaId} onClick={() => setCertificado(c)} className="flex items-center gap-3 rounded-2xl border border-dorado/50 bg-dorado-suave p-3 text-left hover:border-dorado">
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
          <ul className="divide-y divide-gris">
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
          <div className="flex justify-end sm:col-span-2">
            <Boton type="submit">Guardar</Boton>
          </div>
        </form>
      </Tarjeta>

      {instalacion !== null && instalacion !== "instalada" && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-verde-suave to-casco-suave py-5 pr-28 pl-5">
          <Mascota pose="tableta" alto={120} className="absolute right-3 -bottom-2" />
          <h2 className="text-lg">Lleva DiverLey en tu celular</h2>
          <p className="mt-1 text-sm leading-snug text-texto-suave">Instálala desde aquí, sin tienda. Abre con un toque y sirve sin conexión.</p>
          <BotonInstalar className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-verde px-4 text-sm font-semibold text-white shadow-sm" />
        </div>
      )}

      <button type="button" onClick={salir} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-borde bg-white text-[15px] font-semibold text-naranja-oscuro shadow-tarjeta transition-colors hover:bg-naranja-suave">
        <LogOut size={18} /> Cerrar sesión
      </button>

      <Modal abierto={certificado !== null} onCerrar={() => setCertificado(null)} titulo="Certificado" ancho="max-w-xl">
        {certificado && (
          <div className="rounded-2xl border-4 border-double border-dorado bg-dorado-suave/40 p-8 text-center">
            <Award size={56} className="mx-auto text-dorado" />
            <p className="mt-3 text-xs font-semibold tracking-[0.2em] text-texto-suave uppercase">Certificado de capacitación</p>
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
            <p className="mt-1 text-xs text-gris-oscuro">DiverLey</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
