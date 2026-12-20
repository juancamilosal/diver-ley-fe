"use client";

import { Building2, HardHat } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Aviso, Boton, Campo, Logo, Tarjeta } from "@/components/ui";
import { api, type Usuario } from "@/lib/api";

export default function Ingresar() {
  const router = useRouter();
  const [modo, setModo] = useState<"colaborador" | "admin">("colaborador");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [documento, setDocumento] = useState("");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");

  const ingresar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const { usuario } =
        modo === "admin"
          ? await api<{ usuario: Usuario }>("/auth/ingresar", { cuerpo: { email, clave } })
          : await api<{ usuario: Usuario }>("/auth/ingresar-codigo", { cuerpo: { codigo, documento, clave } });
      router.push(usuario.rol === "admin" ? "/admin" : "/app");
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 py-12">
      <Link href="/" aria-label="Inicio" className="mb-8">
        <Logo tamano={64} />
      </Link>
      <h1 className="text-center text-3xl">Ingresa a Diver_Ley</h1>
      <p className="mt-1 mb-8 text-center text-texto-suave">Sigue aprendiendo donde lo dejaste.</p>

      <Tarjeta className="w-full max-w-md p-6">
        <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-gris p-1">
          {(
            [
              ["colaborador", "Colaborador", HardHat],
              ["admin", "Administrador", Building2],
            ] as const
          ).map(([m, t, Icono]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setModo(m);
                setError("");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${modo === m ? "bg-white text-texto shadow" : "text-texto-suave"}`}
            >
              <Icono size={18} /> {t}
            </button>
          ))}
        </div>

        <form onSubmit={ingresar} className="space-y-4">
          {modo === "colaborador" ? (
            <>
              <Campo etiqueta="Código de la empresa" required value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="ANDINA" autoCapitalize="characters" ayuda="Te lo da el administrador de tu empresa." />
              <Campo etiqueta="Número de documento" required inputMode="numeric" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="1020345678" autoComplete="username" />
            </>
          ) : (
            <Campo etiqueta="Correo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          )}
          <Campo etiqueta="Contraseña" type="password" required value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" />
          {error && <Aviso>{error}</Aviso>}
          <Boton type="submit" ancho tamano="grande" cargando={enviando}>
            Ingresar
          </Boton>
        </form>
        {modo === "colaborador" && (
          <p className="mt-4 text-center text-xs text-texto-suave">¿Olvidaste tu contraseña? Pídele al administrador que te asigne una nueva.</p>
        )}
      </Tarjeta>

      <p className="mt-6 text-sm text-texto-suave">
        ¿Tu empresa aún no tiene Diver_Ley?{" "}
        <Link href="/registro" className="font-extrabold text-verde hover:underline">
          Suscríbela
        </Link>
      </p>
    </div>
  );
}
