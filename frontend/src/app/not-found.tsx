import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { BotonLink, Logo, Mascota } from "@/components/ui";

export default function NoEncontrada() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-white px-5 py-16 text-center">
      <Link href="/" aria-label="DiverLey, inicio" className="mb-10">
        <Logo tamano={36} conTexto />
      </Link>
      <span className="flex size-48 items-end justify-center rounded-full bg-gradient-to-b from-verde-suave to-casco-suave">
        <Mascota pose="libro" alto={200} />
      </span>
      <h1 className="mt-8 text-3xl">Esta página no existe</h1>
      <p className="mt-2 max-w-md text-texto-suave">Revisa la dirección o vuelve al inicio para seguir aprendiendo.</p>
      <BotonLink href="/" tamano="grande" className="mt-7">
        <ArrowLeft size={17} /> Volver al inicio
      </BotonLink>
    </div>
  );
}
