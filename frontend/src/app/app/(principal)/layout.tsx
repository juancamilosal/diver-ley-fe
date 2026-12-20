"use client";

import { ClipboardCheck, Home, LogOut, Trophy, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EstadoUsuario } from "@/components/EstadoUsuario";
import { ConProgreso, useProgreso } from "@/components/Progreso";
import { salir, useUsuario } from "@/components/Sesion";
import { Aviso, Avatar, Barra, Logo, Tarjeta, Mascota } from "@/components/ui";

const menu = [
  { href: "/app", texto: "Aprender", icono: Home },
  { href: "/app/evaluaciones", texto: "Evaluaciones", icono: ClipboardCheck },
  { href: "/app/liga", texto: "Liga", icono: Trophy },
  { href: "/app/perfil", texto: "Perfil", icono: User },
];

function MetaDiaria() {
  const { ruta } = useProgreso();
  if (!ruta) return null;
  const p = ruta.progreso;
  const cumplida = p.xpHoy >= p.metaDiaria;
  return (
    <Tarjeta className="p-5">
      <h3 className="text-base">Meta del día</h3>
      <div className="mt-3 flex items-center gap-3">
        <Barra valor={(p.xpHoy / p.metaDiaria) * 100} color={cumplida ? "bg-verde" : "bg-dorado"} alto="h-2.5" />
        <span className="shrink-0 font-titulo font-bold">
          {Math.min(p.xpHoy, p.metaDiaria)}/{p.metaDiaria} XP
        </span>
      </div>
      <p className="mt-2 text-sm text-texto-suave">{cumplida ? "¡Cumpliste la meta de hoy!" : "Una lección son unos 15 XP."}</p>
    </Tarjeta>
  );
}

function Marco({ children }: { children: ReactNode }) {
  const { usuario } = useUsuario();
  const { ruta, error } = useProgreso();
  const actual = usePathname();
  const activo = (href: string) => (href === "/app" ? actual === "/app" : actual.startsWith(href));

  return (
    <div className="flex min-h-screen flex-1">
      {/* Menú lateral */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-borde bg-white px-3 py-5 md:flex">
        <Link href="/app" className="mb-7 px-3">
          <Logo tamano={34} conTexto />
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5">
          {menu.map(({ href, texto, icono: Icono }) => (
            <Link
              key={href}
              href={href}
              aria-current={activo(href) ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                activo(href) ? "bg-verde-suave text-verde-oscuro" : "text-texto-suave hover:bg-fondo hover:text-texto"
              }`}
            >
              {activo(href) && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-verde" />}
              <Icono size={19} /> {texto}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-borde px-1 pt-4">
          <Avatar nombre={usuario.nombre} tamano={34} color="bg-verde" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{usuario.nombre}</p>
            <p className="truncate text-xs text-texto-suave">{usuario.empresa.razonSocial}</p>
          </div>
          <button onClick={salir} className="rounded-lg p-2 text-gris-oscuro hover:bg-fondo hover:text-texto" aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Encabezado en celular */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-borde bg-white px-4 py-3 md:hidden">
          <Logo tamano={32} />
          <EstadoUsuario compacto />
        </header>

        <div className="mx-auto flex w-full max-w-5xl flex-1 gap-8 px-4 py-6 pb-28 md:px-8 md:pb-8">
          <main className="min-w-0 flex-1">
            {error && <Aviso>{error}</Aviso>}
            {children}
          </main>
          {/* Columna derecha */}
          <aside className="sticky top-6 hidden h-fit w-72 shrink-0 space-y-4 lg:block">
            <div className="flex justify-end">
              <EstadoUsuario />
            </div>
            <MetaDiaria />
            {ruta && (
              <Tarjeta className="p-5">
                <h3 className="text-base">Tu avance</h3>
                <p className="mt-1 text-sm text-texto-suave">
                  {ruta.progreso.leccionesCompletadas} de {ruta.progreso.totalLecciones} lecciones de {usuario.empresa.razonSocial}
                </p>
                <div className="mt-3">
                  <Barra valor={ruta.progreso.totalLecciones ? (ruta.progreso.leccionesCompletadas / ruta.progreso.totalLecciones) * 100 : 0} />
                </div>
              </Tarjeta>
            )}
            <div className="flex items-end gap-3 rounded-2xl bg-gradient-to-br from-verde-suave to-casco-suave pt-4 pr-4 pl-3">
              <Mascota pose="libro" alto={112} />
              <p className="pb-4 text-sm leading-snug font-semibold text-navy">Cinco minutos al día bastan para llegar preparado a la auditoría.</p>
            </div>
          </aside>
        </div>

        {/* Barra de abajo en celular */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-borde bg-white md:hidden">
          {menu.map(({ href, texto, icono: Icono }) => (
            <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${activo(href) ? "text-verde" : "text-gris-oscuro"}`}>
              <span className={`rounded-xl px-4 py-1 ${activo(href) ? "bg-verde-suave" : ""}`}>
                <Icono size={22} />
              </span>
              {texto}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

export default function LayoutPrincipal({ children }: { children: ReactNode }) {
  return (
    <ConProgreso>
      <Marco>{children}</Marco>
    </ConProgreso>
  );
}
