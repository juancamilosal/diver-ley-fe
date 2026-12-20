import type { ReactNode } from "react";
import { ConSesion } from "@/components/Sesion";

export default function LayoutColaborador({ children }: { children: ReactNode }) {
  return <ConSesion rol="colaborador">{children}</ConSesion>;
}
