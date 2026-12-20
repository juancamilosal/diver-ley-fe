"use client";

import { ArrowRight, Eye, EyeOff, LogOut, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, type Usuario } from "@/lib/api";
import { salir } from "./Sesion";
import { Aviso, Boton, Campo, Logo, Mascota } from "./ui";

/**
 * Primera vez que la persona ingresa: la contraseña se la dio el
 * administrador y es provisional, así que crea la suya antes de seguir.
 */
export function CrearClave({ usuario, onListo }: { usuario: Usuario; onListo: () => void }) {
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const larga = nueva.length >= 8;
  const iguales = nueva !== "" && nueva === confirmar;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!larga) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (!iguales) return setError("Las contraseñas no coinciden.");
    setEnviando(true);
    try {
      await api("/yo/clave", { metodo: "PUT", cuerpo: { nueva } });
      onListo();
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-1 flex-col items-center bg-fondo px-5 pt-8 pb-10">
      <div className="flex w-full max-w-md items-center justify-between">
        <Logo tamano={32} conTexto />
        <button type="button" onClick={salir} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-texto-suave hover:bg-gris">
          <LogOut size={16} /> Salir
        </button>
      </div>

      <div className="mt-8 flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-navy-claro py-6 pr-32 pl-6 text-white shadow-elevada">
          <div className="absolute -top-16 -right-10 size-48 rounded-full bg-verde-vivo/30 blur-3xl" />
          <Mascota pose="escudo" alto={150} className="absolute right-2 -bottom-3" />
          <p className="relative text-sm text-white/70">{usuario.empresa.razonSocial}</p>
          <h1 className="relative mt-1 text-2xl leading-tight text-white">¡Bienvenido, {usuario.nombre.split(" ")[0]}!</h1>
          <p className="relative mt-2 text-sm leading-snug text-white/80">Antes de empezar, crea tu propia contraseña. La que te dieron era provisional.</p>
        </div>

        <form onSubmit={guardar} className="mt-5 space-y-4 rounded-3xl border border-borde bg-white p-6 shadow-tarjeta">
          <div className="relative">
            <Campo
              etiqueta="Tu nueva contraseña"
              type={ver ? "text" : "password"}
              required
              autoFocus
              autoComplete="new-password"
              value={nueva}
              onChange={(e) => {
                setNueva(e.target.value);
                setError("");
              }}
              className="[&_input]:pr-12"
            />
            <button
              type="button"
              onClick={() => setVer(!ver)}
              className="absolute right-2 bottom-1.5 rounded-lg p-2 text-gris-oscuro hover:bg-gris"
              aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {ver ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <Campo etiqueta="Repite la contraseña" type={ver ? "text" : "password"} required autoComplete="new-password" value={confirmar} onChange={(e) => {
              setConfirmar(e.target.value);
              setError("");
            }} />

          <ul className="space-y-1.5 text-sm">
            {[
              [larga, "Al menos 8 caracteres"],
              [iguales, "Las dos son iguales"],
            ].map(([ok, t]) => (
              <li key={t as string} className={`flex items-center gap-2 ${ok ? "font-semibold text-verde-oscuro" : "text-texto-suave"}`}>
                <span className={`flex size-5 items-center justify-center rounded-full text-[11px] ${ok ? "bg-verde text-white" : "border border-borde bg-fondo"}`}>{ok ? "✓" : ""}</span>
                {t as string}
              </li>
            ))}
          </ul>

          {error && <Aviso>{error}</Aviso>}
          <Boton type="submit" relieve ancho tamano="grande" cargando={enviando}>
            Guardar y empezar <ArrowRight size={18} />
          </Boton>
          <p className="flex items-start gap-2 text-xs leading-relaxed text-texto-suave">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-verde" />
            Solo tú la conoces. Si la olvidas, pídele al administrador de tu empresa una nueva.
          </p>
        </form>
      </div>
    </div>
  );
}
