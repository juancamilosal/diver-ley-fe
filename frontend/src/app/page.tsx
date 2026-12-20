import { Award, BarChart3, BookOpen, Building2, ClipboardCheck, Flame, Smartphone, Trophy, Users, Zap } from "lucide-react";
import Link from "next/link";
import { Planes } from "@/components/Planes";
import { BotonLink, Logo } from "@/components/ui";

export default function Inicio() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-borde bg-crema/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="Diver_Ley, inicio">
            <Logo tamano={36} conTexto />
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <a href="#como-funciona" className="hidden text-sm font-bold text-texto-suave hover:text-texto sm:block">
              Cómo funciona
            </a>
            <a href="#planes" className="hidden text-sm font-bold text-texto-suave hover:text-texto sm:block">
              Planes
            </a>
            <Link href="/ingresar" className="px-3 text-sm font-extrabold text-verde uppercase hover:underline">
              Ingresar
            </Link>
            <BotonLink href="/registro" className="hidden sm:inline-flex">
              Empezar
            </BotonLink>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Portada */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-[1.1fr_1fr] md:py-24">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-verde-suave px-3 py-1 text-xs font-extrabold tracking-wide text-verde-oscuro uppercase">
              <Zap size={14} /> Capacitación HSEQ que se juega
            </p>
            <h1 className="text-4xl leading-[1.1] md:text-[54px]">
              Tu equipo aprende la norma en <span className="text-verde">cinco minutos al día</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-texto-suave">
              Lecciones cortas, rachas, XP y ligas para que tus colaboradores dominen la norma colombiana y los
              procedimientos de tu empresa. Tú ves el avance de cada persona y llegas preparado a la auditoría.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <BotonLink href="/registro" className="h-14 px-7 text-base">
                Suscribir mi empresa
              </BotonLink>
              <BotonLink href="/ingresar" variante="secundario" className="h-14 px-7 text-base">
                Ya tengo cuenta
              </BotonLink>
            </div>
            <p className="mt-4 text-sm text-texto-suave">14 días gratis. Sin tarjeta para empezar.</p>
          </div>

          {/* Vista previa de una lección */}
          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -top-5 -right-3 z-10 flex items-center gap-1.5 rounded-2xl bg-white px-3 py-2 font-titulo font-bold text-naranja shadow-lg ring-2 ring-borde">
              <Flame size={20} fill="currentColor" /> 12 días
            </div>
            <div className="rounded-[28px] border-2 border-borde bg-white p-6 shadow-xl">
              <div className="mb-5 flex items-center gap-3">
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-gris">
                  <div className="h-full w-3/5 rounded-full bg-verde" />
                </div>
                <span className="text-sm font-bold text-texto-suave">3/5</span>
              </div>
              <p className="text-xs font-extrabold tracking-wide text-verde uppercase">Trabajo en alturas</p>
              <p className="mt-2 font-titulo text-xl font-bold">¿Desde qué altura se considera trabajo en alturas?</p>
              <div className="mt-5 space-y-3">
                {["1,50 m", "2,00 m", "3,00 m"].map((o, i) => (
                  <div
                    key={o}
                    className={`rounded-2xl border-2 px-4 py-3 font-bold ${i === 1 ? "border-verde bg-verde-suave text-verde-oscuro" : "border-borde"}`}
                  >
                    {o}
                  </div>
                ))}
              </div>
              <div className="mt-5 rounded-2xl bg-verde-suave p-4 text-sm text-verde-oscuro">
                <p className="font-extrabold">¡Correcto! +2 XP</p>
                <p className="mt-1">Desde 2,0 m sobre un nivel inferior. Res. 4272 de 2021, art. 2.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Cómo funciona */}
        <section id="como-funciona" className="border-y-2 border-borde bg-white py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-center text-3xl md:text-4xl">Cómo funciona</h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-texto-suave">
              Te suscribes con los datos de tu empresa, creas a tus colaboradores y ellos estudian desde el celular o el
              computador. Solo ven los temas de tu empresa.
            </p>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                { i: <Building2 />, t: "1. Suscribe tu empresa", d: "Registra la empresa, elige el plan según tu número de colaboradores y empieza la prueba gratis." },
                { i: <Users />, t: "2. Crea a tu equipo", d: "Agrega a cada colaborador con su documento. Entra con el código de tu empresa, sin necesidad de correo." },
                { i: <BookOpen />, t: "3. Publica temas y evaluaciones", d: "Usa los temas de ejemplo (SG-SST, alturas, emergencias…) o crea los tuyos con tus procedimientos." },
              ].map((p) => (
                <div key={p.t} className="rounded-[24px] border-2 border-borde bg-crema p-6">
                  <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-verde text-white">{p.i}</div>
                  <h3 className="text-lg">{p.t}</h3>
                  <p className="mt-2 text-sm text-texto-suave">{p.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Para quién */}
        <section className="mx-auto grid max-w-6xl gap-6 px-5 py-20 md:grid-cols-2">
          <div className="rounded-[28px] bg-navy p-8 text-white">
            <p className="text-xs font-extrabold tracking-[0.12em] text-menta uppercase">Para el administrador</p>
            <h2 className="mt-2 text-2xl">Evidencia de capacitación lista para el auditor</h2>
            <ul className="mt-6 space-y-4">
              {[
                { i: <BarChart3 size={20} />, t: "Avance de cada colaborador y de cada área, en tiempo real." },
                { i: <ClipboardCheck size={20} />, t: "Evaluaciones con tiempo, puntaje mínimo e intentos; resultados por pregunta." },
                { i: <Users size={20} />, t: "Crea, edita y desactiva colaboradores según tu plan." },
                { i: <BookOpen size={20} />, t: "Temas con lecciones de 4 tipos de pregunta, con la norma que sustenta cada respuesta." },
              ].map((x) => (
                <li key={x.t} className="flex gap-3">
                  <span className="mt-0.5 text-menta">{x.i}</span>
                  <span className="text-white/90">{x.t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[28px] border-2 border-borde bg-white p-8">
            <p className="text-xs font-extrabold tracking-[0.12em] text-verde uppercase">Para tus colaboradores</p>
            <h2 className="mt-2 text-2xl">Aprender se siente como jugar</h2>
            <ul className="mt-6 space-y-4">
              {[
                { i: <Flame size={20} />, t: "Rachas y meta diaria de 30 XP para practicar un poco cada día." },
                { i: <Trophy size={20} />, t: "Liga semanal: se comparan con sus compañeros de la empresa." },
                { i: <Award size={20} />, t: "Certificado al completar cada tema y calificaciones de sus evaluaciones." },
                { i: <Smartphone size={20} />, t: "En el celular o en el computador, con el mismo avance." },
              ].map((x) => (
                <li key={x.t} className="flex gap-3">
                  <span className="mt-0.5 text-verde">{x.i}</span>
                  <span className="text-texto-suave">{x.t}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Planes */}
        <section id="planes" className="border-t-2 border-borde bg-white py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-center text-3xl md:text-4xl">Planes según tu equipo</h2>
            <p className="mx-auto mt-3 mb-10 max-w-2xl text-center text-texto-suave">
              Pagas por el número de colaboradores que pueden estudiar. Puedes cambiar de plan cuando quieras.
            </p>
            <Planes />
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-borde py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-sm text-texto-suave sm:flex-row">
          <Logo tamano={28} conTexto />
          <p>Las preguntas normativas las revisa un profesional SST con licencia.</p>
        </div>
      </footer>
    </div>
  );
}
