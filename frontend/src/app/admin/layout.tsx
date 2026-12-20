"use client";

import { BookOpen, Building2, ClipboardCheck, CreditCard, LayoutDashboard, LogOut, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ConSesion, salir, useUsuario } from "@/components/Sesion";
import { Avatar, Logo } from "@/components/ui";

const menu = [
  { href: "/admin", texto: "Resumen", icono: LayoutDashboard },
  { href: "/admin/colaboradores", texto: "Colaboradores", icono: Users },
  { href: "/admin/temas", texto: "Temas", icono: BookOpen },
  { href: "/admin/evaluaciones", texto: "Evaluaciones", icono: ClipboardCheck },
  { href: "/admin/suscripcion", texto: "Suscripción", icono: CreditCard },
  { href: "/admin/empresa", texto: "Empresa", icono: Building2 },
];

function Marco({ children }: { children: ReactNode }) {
  const { usuario } = useUsuario();
  const ruta = usePathname();
  const activo = (href: string) => (href === "/admin" ? ruta === "/admin" : ruta.startsWith(href));
  return (
    <div className="flex min-h-screen flex-1">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-navy-oscuro px-3 py-5 text-white lg:flex">
        <Link href="/admin" className="mb-1 px-3">
          <Logo tamano={34} conTexto claro />
        </Link>
        <p className="mb-6 truncate px-3 pt-4 text-xs font-medium tracking-[0.14em] text-white/40 uppercase">Administración</p>
        <nav className="flex flex-1 flex-col gap-0.5">
          {menu.map(({ href, texto, icono: Icono }) => (
            <Link
              key={href}
              href={href}
              aria-current={activo(href) ? "page" : undefined}
              className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                activo(href) ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
              }`}
            >
              {activo(href) && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-verde-vivo" />}
              <Icono size={18} className={activo(href) ? "text-menta" : ""} /> {texto}
            </Link>
          ))}
        </nav>
        <div className="mb-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
          <p className="text-[11px] font-medium tracking-wide text-white/45 uppercase">Código de la empresa</p>
          <p className="font-titulo text-base font-bold tracking-[0.2em] text-menta">{usuario.empresa.codigo}</p>
        </div>
        <div className="flex items-center gap-3 border-t border-white/10 px-1 pt-4">
          <Avatar nombre={usuario.nombre} tamano={34} color="bg-verde" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{usuario.nombre}</p>
            <p className="truncate text-xs text-white/50">{usuario.empresa.razonSocial}</p>
          </div>
          <button onClick={salir} className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Menú para pantallas pequeñas */}
        <header className="sticky top-0 z-30 bg-navy-oscuro text-white lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Logo tamano={30} conTexto claro />
            <button onClick={salir} className="rounded-lg p-2 text-white/60" aria-label="Cerrar sesión">
              <LogOut size={19} />
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2.5">
            {menu.map(({ href, texto, icono: Icono }) => (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium ${activo(href) ? "bg-white/15 text-white" : "text-white/60"}`}
              >
                <Icono size={15} /> {texto}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-10 md:py-9">{children}</main>
      </div>
    </div>
  );
}

export default function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <ConSesion rol="admin">
      <Marco>{children}</Marco>
    </ConSesion>
  );
}
