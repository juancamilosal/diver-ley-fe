"use client";

import { Activity, ArrowRight, BookOpen, ClipboardCheck, Flame, Target, TriangleAlert, Users } from "lucide-react";
import Link from "next/link";
import { GraficaActividad } from "@/components/GraficaActividad";
import { useUsuario } from "@/components/Sesion";
import { Aviso, Avatar, Barra, BotonLink, Cargando, Estadistica, Insignia, Tarjeta } from "@/components/ui";
import { type Resumen } from "@/lib/api";
import { fechaCorta, haceCuanto } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";
import { useParametro } from "@/lib/useParametro";

export default function PanelResumen() {
  const { usuario } = useUsuario();
  const { datos, error } = useDatos<Resumen>("/admin/resumen");
  const bienvenida = useParametro("bienvenida") !== null;

  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;
  const { totales: t, suscripcion: su } = datos;
  const sinEquipo = t.colaboradores === 0;
  const sinTemas = t.temasPublicados === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-texto-suave">{usuario.empresa.razonSocial}</p>
          <h1 className="text-3xl">Hola, {usuario.nombre.split(" ")[0]}</h1>
        </div>
        <div className="rounded-2xl border-2 border-dashed border-borde bg-white px-4 py-2 text-sm">
          Código para tus colaboradores: <span className="font-titulo text-lg font-bold tracking-widest text-verde">{usuario.empresa.codigo}</span>
        </div>
      </div>

      {!su.vigente ? (
        <Aviso>
          Tu suscripción venció el {fechaCorta(su.fin)}. Tus colaboradores no pueden estudiar hasta que la renueves.{" "}
          <Link href="/admin/suscripcion" className="underline">
            Renovar ahora
          </Link>
        </Aviso>
      ) : su.estado === "prueba" ? (
        <Aviso tipo="info">
          Estás en la prueba gratis del plan {su.plan.nombre}: te quedan {su.diasRestantes} días.{" "}
          <Link href="/admin/suscripcion" className="font-extrabold underline">
            Activar el plan
          </Link>
        </Aviso>
      ) : null}

      {(bienvenida || sinEquipo || sinTemas) && (
        <Tarjeta className="p-6">
          <h2 className="text-xl">{bienvenida ? "¡Bienvenido a Diver_Ley!" : "Termina de preparar tu cuenta"}</h2>
          <p className="mt-1 text-sm text-texto-suave">Tres pasos para que tu equipo empiece a estudiar.</p>
          <ol className="mt-5 grid gap-3 md:grid-cols-3">
            {[
              { hecho: !sinTemas, t: "Publica temas", d: "Importa los de ejemplo o crea los tuyos.", href: "/admin/temas", i: <BookOpen size={20} /> },
              { hecho: !sinEquipo, t: "Crea a tus colaboradores", d: "Con su documento entran a la app.", href: "/admin/colaboradores", i: <Users size={20} /> },
              { hecho: datos.evaluaciones.length > 0, t: "Crea una evaluación", d: "Con tiempo y puntaje mínimo.", href: "/admin/evaluaciones", i: <ClipboardCheck size={20} /> },
            ].map((p) => (
              <li key={p.t}>
                <Link href={p.href} className={`flex h-full gap-3 rounded-2xl border-2 p-4 transition hover:border-verde ${p.hecho ? "border-verde/40 bg-verde-suave" : "border-borde"}`}>
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${p.hecho ? "bg-verde text-white" : "bg-gris text-texto-suave"}`}>{p.i}</span>
                  <span>
                    <span className="block font-bold">
                      {p.t} {p.hecho && "✓"}
                    </span>
                    <span className="block text-sm text-texto-suave">{p.d}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Tarjeta>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Estadistica icono={<Users />} valor={`${t.colaboradores} / ${t.maxColaboradores}`} etiqueta="Colaboradores activos" fondo="bg-gris" color="text-navy" />
        <Estadistica icono={<Activity />} valor={`${t.activosSemana}`} etiqueta="Practicaron esta semana" />
        <Estadistica icono={<Target />} valor={`${t.avancePromedio} %`} etiqueta="Avance promedio de la ruta" fondo="bg-dorado-suave" color="text-dorado-oscuro" />
        <Estadistica icono={<ClipboardCheck />} valor={t.promedioEval === null ? "—" : `${t.promedioEval} %`} etiqueta="Promedio en evaluaciones" fondo="bg-naranja-suave" color="text-naranja-oscuro" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Tarjeta className="p-6">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-lg">Actividad de los últimos 14 días</h2>
            <span className="text-sm text-texto-suave">{t.xpSemana} XP esta semana</span>
          </div>
          <GraficaActividad datos={datos.actividad} />
        </Tarjeta>

        <Tarjeta className="p-6">
          <h2 className="mb-4 text-lg">Avance por área</h2>
          {datos.porArea.length === 0 ? (
            <p className="text-sm text-texto-suave">Cuando tengas colaboradores con área verás aquí su avance.</p>
          ) : (
            <ul className="space-y-4">
              {datos.porArea.map((a) => (
                <li key={a.area}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-bold">{a.area}</span>
                    <span className="text-texto-suave">
                      {a.avance} % · {a.colaboradores} {a.colaboradores === 1 ? "persona" : "personas"}
                    </span>
                  </div>
                  <Barra valor={a.avance} color={a.avance >= 70 ? "bg-verde" : a.avance >= 40 ? "bg-dorado" : "bg-naranja"} />
                  <p className="mt-1 text-xs text-texto-suave">{a.alDia} % practicó en los últimos 7 días</p>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg">Más activos esta semana</h2>
            <Link href="/admin/colaboradores" className="text-sm font-extrabold text-verde hover:underline">
              Ver todos
            </Link>
          </div>
          <ListaColaboradores lista={datos.destacados} vacio="Aún nadie ha practicado esta semana." mostrar="xp" />
        </Tarjeta>
        <Tarjeta className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <TriangleAlert size={20} className="text-naranja" />
            <h2 className="text-lg">Necesitan un empujón</h2>
          </div>
          <ListaColaboradores lista={datos.porReforzar} vacio="Sin colaboradores todavía." mostrar="avance" />
        </Tarjeta>
      </div>

      <Tarjeta className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg">Evaluaciones recientes</h2>
          <BotonLink href="/admin/evaluaciones" variante="secundario" className="h-9 px-3 text-xs">
            Gestionar
          </BotonLink>
        </div>
        {datos.evaluaciones.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no has creado evaluaciones.</p>
        ) : (
          <ul className="divide-y-2 divide-gris">
            {datos.evaluaciones.map((e) => (
              <li key={e.id}>
                <Link href={`/admin/evaluaciones/${e.id}/resultados`} className="flex items-center gap-4 py-3 hover:opacity-80">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{e.titulo}</p>
                    <p className="text-sm text-texto-suave">
                      {e.presentaron} presentaron · {e.aprobaron} aprobaron
                      {e.fechaLimite && ` · hasta el ${fechaCorta(e.fechaLimite)}`}
                    </p>
                  </div>
                  {!e.publicada && <Insignia>Borrador</Insignia>}
                  <span className="font-titulo text-xl font-bold">{e.promedio === null ? "—" : `${e.promedio} %`}</span>
                  <ArrowRight size={18} className="text-gris-oscuro" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}

function ListaColaboradores({ lista, vacio, mostrar }: { lista: Resumen["destacados"]; vacio: string; mostrar: "xp" | "avance" }) {
  if (lista.length === 0) return <p className="text-sm text-texto-suave">{vacio}</p>;
  return (
    <ul className="space-y-3">
      {lista.map((c) => (
        <li key={c.id}>
          <Link href={`/admin/colaboradores/${c.id}`} className="flex items-center gap-3 rounded-2xl p-1 hover:bg-crema">
            <Avatar nombre={c.nombre} tamano={38} color={mostrar === "xp" ? "bg-verde" : "bg-naranja"} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{c.nombre}</p>
              <p className="truncate text-xs text-texto-suave">
                {c.cargo || "Sin cargo"} · {haceCuanto(c.ultimaPractica)}
              </p>
            </div>
            {mostrar === "xp" ? (
              <span className="flex items-center gap-3 text-sm font-bold">
                <span className="flex items-center gap-1 text-naranja">
                  <Flame size={16} fill="currentColor" /> {c.racha}
                </span>
                <span>{c.xpSemana} XP</span>
              </span>
            ) : (
              <span className="w-24">
                <span className="mb-1 block text-right text-xs font-bold">{c.avance} %</span>
                <Barra valor={c.avance} color="bg-naranja" alto="h-2" />
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
