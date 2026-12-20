"use client";

import { ArrowRight, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Aviso, Boton, Campo, Logo, Mascota } from "@/components/ui";
import { api, type Usuario } from "@/lib/api";

export default function IngresarPlataforma() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const ingresar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const { usuario } = await api<{ usuario: Pick<Usuario, "rol"> }>("/auth/ingresar", { cuerpo: { email, clave } });
      if (usuario.rol !== "plataforma") {
        // Es el administrador de una empresa: va a su panel.
        router.push(usuario.rol === "admin" ? "/admin" : "/app");
        return;
      }
      router.push("/plataforma");
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#070d19] px-5 py-16">
      <div className="cuadricula-clara absolute inset-0" />
      <div className="absolute -top-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-dorado/10 blur-3xl" aria-hidden />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-4 text-center">
          <Mascota pose="brazos" alto={150} className="-mb-1" />
          <Logo tamano={44} conTexto claro />
          <span className="rounded-md bg-dorado/15 px-2.5 py-1 text-xs font-semibold tracking-[0.16em] text-dorado uppercase">Administración de la plataforma</span>
        </div>
        <form onSubmit={ingresar} className="space-y-4 rounded-2xl bg-white p-7 shadow-flotante">
          <div className="mb-2 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-navy text-dorado">
              <LockKeyhole size={19} />
            </span>
            <div>
              <h1 className="text-xl">Ingresar</h1>
              <p className="text-sm text-texto-suave">Acceso a todas las empresas</p>
            </div>
          </div>
          <Campo etiqueta="Correo" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
          {error && <Aviso>{error}</Aviso>}
          <Boton type="submit" variante="navy" tamano="grande" ancho cargando={enviando}>
            Ingresar <ArrowRight size={17} />
          </Boton>
        </form>
        <p className="mt-6 text-center text-sm text-white/45">
          ¿Eres una empresa?{" "}
          <Link href="/ingresar" className="font-semibold text-white/80 hover:text-white">
            Ingresa aquí
          </Link>
        </p>
      </div>
    </div>
  );
}
