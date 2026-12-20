import type { ReactNode } from "react";
import { ConSesionPlataforma, MarcoPlataforma } from "@/components/Plataforma";

export default function LayoutPlataforma({ children }: { children: ReactNode }) {
  return (
    <ConSesionPlataforma>
      <MarcoPlataforma>{children}</MarcoPlataforma>
    </ConSesionPlataforma>
  );
}
