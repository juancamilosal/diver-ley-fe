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
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r-2 border-borde bg-white p-4 lg:flex">
        <Link href="/admin" className="mb-8 px-2 pt-2">
          <Logo tamano={36} conTexto />
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {menu.map(({ href, texto, icono: Icono }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-[15px] font-extrabold tracking-wide uppercase transition ${
                activo(href) ? "border-verde/40 bg-verde-suave text-verde-oscuro" : "border-transparent text-texto-suave hover:bg-gris"
              }`}
            >
              <Icono size={22} /> {texto}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-crema p-3">
          <Avatar nombre={usuario.nombre} tamano={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{usuario.nombre}</p>
            <p className="truncate text-xs text-texto-suave">{usuario.empresa.razonSocial}</p>
          </div>
          <button onClick={salir} className="rounded-xl p-2 text-gris-oscuro hover:bg-white hover:text-naranja" aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Menú para pantallas pequeñas */}
        <header className="sticky top-0 z-30 border-b-2 border-borde bg-white lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Logo tamano={32} conTexto />
            <button onClick={salir} className="rounded-xl p-2 text-gris-oscuro" aria-label="Cerrar sesión">
              <LogOut size={20} />
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
            {menu.map(({ href, texto, icono: Icono }) => (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold uppercase ${activo(href) ? "bg-verde-suave text-verde-oscuro" : "text-texto-suave"}`}
              >
                <Icono size={16} /> {texto}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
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
