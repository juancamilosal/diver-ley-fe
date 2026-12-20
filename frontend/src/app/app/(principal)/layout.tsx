"use client";

import { ClipboardCheck, LogOut, Route, Trophy, User, WifiOff } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { EstadoUsuario } from "@/components/EstadoUsuario";
import { ConProgreso, useProgreso } from "@/components/Progreso";
import { salir, useUsuario } from "@/components/Sesion";
import { Aviso, Avatar, Barra, Logo, Tarjeta, Mascota } from "@/components/ui";

const menu = [
  { href: "/app", texto: "Aprender", icono: Route },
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

function oirConexion(o: () => void) {
  window.addEventListener("online", o);
  window.addEventListener("offline", o);
  return () => {
    window.removeEventListener("online", o);
    window.removeEventListener("offline", o);
  };
}

function Marco({ children }: { children: ReactNode }) {
  const { usuario } = useUsuario();
  const { ruta, error } = useProgreso();
  const actual = usePathname();
  const sinConexion = useSyncExternalStore(
    oirConexion,
    () => !navigator.onLine,
    () => false,
  );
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
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-borde/70 bg-white/90 px-4 py-2.5 backdrop-blur-md md:hidden">
          <Logo tamano={30} conTexto />
          <EstadoUsuario compacto />
        </header>
        {sinConexion && (
          <p role="status" className="flex items-center justify-center gap-2 bg-navy px-4 py-2 text-center text-xs font-medium text-white">
            <WifiOff size={14} /> Sin conexión. Puedes seguir con las lecciones ya descargadas.
          </p>
        )}

        <div className="mx-auto flex w-full max-w-5xl flex-1 gap-8 px-4 py-5 pb-32 md:px-8 md:py-6 md:pb-8">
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
        <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-borde/70 bg-white px-1 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-6px_24px_-10px_rgb(11_33_73/0.18)] md:hidden">
          {menu.map(({ href, texto, icono: Icono }) => {
            const a = activo(href);
            return (
              <Link key={href} href={href} aria-current={a ? "page" : undefined} className="group flex flex-col items-center gap-1 select-none">
                <span className={`flex h-8 w-16 items-center justify-center rounded-full transition-all duration-200 ${a ? "bg-verde-suave text-verde-oscuro" : "text-texto-suave group-active:bg-gris"}`}>
                  <Icono size={23} strokeWidth={a ? 2.4 : 2} />
                </span>
                <span className={`text-xs ${a ? "font-bold text-texto" : "font-semibold text-texto-suave"}`}>{texto}</span>
              </Link>
            );
          })}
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
