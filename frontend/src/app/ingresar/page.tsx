"use client";

import { ArrowRight, Building2, ClipboardCheck, Flame, HardHat, Trophy } from "lucide-react";
import Link from "next/link";
import { BotonInstalar } from "@/components/Instalar";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Aviso, Boton, Campo, Logo, Mascota } from "@/components/ui";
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
      router.push(usuario.rol === "plataforma" ? "/plataforma" : usuario.rol === "admin" ? "/admin" : "/app");
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  return (
    <div className="grid flex-1 lg:grid-cols-[1.05fr_1fr]">
      {/* Panel de la marca */}
      <aside className="relative hidden overflow-hidden bg-navy-oscuro text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="cuadricula-clara absolute inset-0" />
        <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-verde-vivo/25 blur-[120px]" />
        <div className="absolute -right-32 bottom-0 size-[380px] rounded-full bg-dorado/10 blur-[110px]" />
        <Link href="/" aria-label="Inicio" className="relative">
          <Logo tamano={38} conTexto claro />
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-[1.15] font-extrabold">
            La norma se aprende <span className="text-menta">un poco cada día</span>.
          </h2>
          <ul className="mt-8 space-y-5">
            {[
              [Flame, "Racha y meta diaria", "Cinco minutos al día mantienen el conocimiento fresco."],
              [ClipboardCheck, "Evaluaciones con evidencia", "Resultados por persona y por pregunta, listos para la auditoría."],
              [Trophy, "Liga de la empresa", "Cada semana el equipo compite por el podio."],
            ].map(([Icono, t, d]) => {
              const I = Icono as typeof Flame;
              return (
                <li key={t as string} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-menta">
                    <I size={19} />
                  </span>
                  <span>
                    <span className="block font-semibold">{t as string}</span>
                    <span className="block text-sm text-white/60">{d as string}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="relative max-w-[60%] text-sm text-white/40">Capacitación en seguridad, salud y ambiente para empresas.</p>
        <Mascota pose="completa" alto={310} className="absolute right-8 bottom-0 drop-shadow-[0_10px_30px_rgb(0_0_0/0.35)] xl:right-14" />
      </aside>

      {/* Formulario */}
      <main className="flex flex-col items-center justify-center bg-white px-5 py-12">
        <div className="w-full max-w-sm">
          <Link href="/" aria-label="Inicio" className="mb-10 inline-block lg:hidden">
            <Logo tamano={38} conTexto />
          </Link>
          <Mascota pose="saludo" alto={110} className="mb-4 lg:hidden" />
          <h1 className="text-[28px] leading-tight">Ingresa a tu cuenta</h1>
          <p className="mt-1.5 mb-7 text-texto-suave">Sigue aprendiendo donde lo dejaste.</p>

          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-gris p-1">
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
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition ${modo === m ? "bg-white text-texto shadow-sm" : "text-texto-suave hover:text-texto"}`}
              >
                <Icono size={16} /> {t}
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
              <Campo etiqueta="Correo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@empresa.com" autoComplete="email" />
            )}
            <Campo etiqueta="Contraseña" type="password" required value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" />
            {error && <Aviso>{error}</Aviso>}
            <Boton type="submit" ancho tamano="grande" cargando={enviando}>
              Ingresar <ArrowRight size={17} />
            </Boton>
          </form>
          {modo === "colaborador" && (
            <p className="mt-4 text-center text-xs text-texto-suave">¿Olvidaste tu contraseña? Pídele al administrador que te asigne una nueva.</p>
          )}

          <BotonInstalar className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-borde bg-fondo text-sm font-semibold text-texto transition-colors hover:bg-gris" />

          <p className="mt-6 border-t border-borde pt-6 text-center text-sm text-texto-suave">
            ¿Tu empresa aún no tiene DiverLey?{" "}
            <Link href="/registro" className="font-semibold text-verde hover:underline">
              Suscríbela
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
