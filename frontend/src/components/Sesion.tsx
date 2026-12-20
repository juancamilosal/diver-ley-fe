"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Rol, type Usuario } from "@/lib/api";
import { borrarDatosGuardados } from "@/lib/pendientes";
import { CrearClave } from "./CrearClave";
import { Cargando } from "./ui";

const Contexto = createContext<{ usuario: Usuario; recargar: () => void } | null>(null);

export function useUsuario() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useUsuario va dentro de <ConSesion>");
  return c;
}

/** Carga el usuario y manda a su lado de la app si entró al que no es. */
export function ConSesion({ rol, children }: { rol: Rol; children: ReactNode }) {
  const router = useRouter();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api<Usuario>("/yo")
      .then((u) => {
        if (u.rol !== rol) {
          router.replace(u.rol === "admin" ? "/admin" : "/app");
          return;
        }
        setUsuario(u);
      })
      .catch(() => router.replace("/ingresar"));
  }, [rol, router, version]);

  if (!usuario) return <Cargando />;
  if (usuario.claveProvisional) return <CrearClave usuario={usuario} onListo={() => setVersion((v) => v + 1)} />;
  return <Contexto.Provider value={{ usuario, recargar: () => setVersion((v) => v + 1) }}>{children}</Contexto.Provider>;
}

export async function salir() {
  await api("/auth/salir", { metodo: "POST" }).catch(() => {});
  // Otra persona puede usar este celular: no se dejan sus datos guardados.
  borrarDatosGuardados();
  // Recarga completa a propósito: limpia el estado de la sesión anterior.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/ingresar";
}
