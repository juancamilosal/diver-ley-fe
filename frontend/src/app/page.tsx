import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  Flame,
  LayoutDashboard,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import { CelularDemo } from "@/components/CelularDemo";
import { BotonInstalar } from "@/components/Instalar";
import { DemoPreguntas } from "@/components/DemoPreguntas";
import { Planes } from "@/components/Planes";
import Image from "next/image";
import { BotonLink, Logo, Mascota, type Pose } from "@/components/ui";

const normas = ["Decreto 1072 de 2015", "Resolución 0312 de 2019", "Resolución 4272 de 2021", "Resolución 1401 de 2007", "Resolución 2184 de 2019"];

const funciones = [
  { i: BookOpen, t: "Temas a tu medida", d: "Crea lecciones con la norma y con los procedimientos de tu empresa, o parte de los temas de ejemplo." },
  { i: ClipboardCheck, t: "Evaluaciones con evidencia", d: "Tiempo límite, nota mínima e intentos. Resultados por persona y acierto por pregunta." },
  { i: BarChart3, t: "Métricas del equipo", d: "Avance por colaborador y por área, quién practica y quién necesita refuerzo." },
  { i: Flame, t: "Hábito diario", d: "Racha, meta diaria y XP para que estudiar cinco minutos se vuelva costumbre." },
  { i: Trophy, t: "Liga de la empresa", d: "Un ranking semanal entre compañeros que mantiene la motivación." },
  { i: Award, t: "Certificados por tema", d: "Cada colaborador recibe su certificado al completar un tema." },
];

const pasos = [
  { i: Building2, pose: "portatil" as Pose, t: "Suscribe tu empresa", d: "Registra los datos de la empresa y elige el plan según tu número de colaboradores." },
  { i: Users, pose: "tableta" as Pose, t: "Crea a tu equipo", d: "Agrega a cada persona con su documento. Entran con el código de tu empresa, sin necesidad de correo." },
  { i: FileCheck2, pose: "escudo" as Pose, t: "Publica y mide", d: "Publica temas y evaluaciones. Sigue el avance de cada persona desde el panel." },
];

const preguntas = [
  { p: "¿Los colaboradores necesitan correo electrónico?", r: "No. Ingresan con el código de la empresa, su número de documento y una contraseña que les entrega el administrador." },
  { p: "¿Puedo crear mis propios temas y evaluaciones?", r: "Sí. Escribes las lecciones y las preguntas con tus procedimientos, y decides cuándo publicarlas. También puedes importar los temas de ejemplo y ajustarlos." },
  { p: "¿Quién ve el contenido de mi empresa?", r: "Solo tus colaboradores. Cada empresa tiene sus propios temas, evaluaciones y resultados, separados de las demás." },
  { p: "¿Qué pasa cuando termina la prueba gratis?", r: "Eliges un plan desde el panel para que el equipo siga estudiando. El contenido y el avance se conservan." },
  { p: "¿Puedo cambiar de plan?", r: "Sí, en cualquier momento desde el panel, según el número de colaboradores que necesites." },
];

const barras = [38, 52, 44, 61, 70, 22, 16, 58, 66, 74, 69, 83, 30, 91];

export default function Inicio() {
  return (
    <div className="flex flex-1 flex-col bg-white">
      <header className="sticky top-0 z-40 border-b border-borde/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="DiverLey, inicio">
            <Logo tamano={34} conTexto />
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-texto-suave md:flex">
            <a href="#funciones" className="transition-colors hover:text-texto">
              Funciones
            </a>
            <a href="#tipos" className="transition-colors hover:text-texto">
              Preguntas interactivas
            </a>
            <a href="#como-funciona" className="transition-colors hover:text-texto">
              Cómo funciona
            </a>
            <a href="#planes" className="transition-colors hover:text-texto">
              Planes
            </a>
            <a href="#preguntas" className="transition-colors hover:text-texto">
              Dudas
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/ingresar" className="rounded-xl px-3 py-2 text-sm font-semibold text-texto transition-colors hover:bg-fondo">
              Ingresar
            </Link>
            <BotonLink href="/registro" className="hidden sm:inline-flex">
              Empezar gratis
            </BotonLink>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Portada */}
        <section className="relative overflow-hidden">
          <div className="cuadricula absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" />
          <div className="absolute -top-56 left-1/2 size-[720px] -translate-x-1/2 rounded-full bg-verde-vivo/15 blur-[130px]" />

          <div className="relative mx-auto max-w-6xl px-5 pt-16 text-center md:pt-24">
            <p className="aparecer inline-flex items-center gap-2 rounded-full border border-verde/20 bg-verde-suave px-3.5 py-1.5 text-[13px] font-medium text-verde-oscuro">
              <Sparkles size={14} /> Capacitación en seguridad, salud y ambiente
            </p>
            <h1 className="aparecer mx-auto mt-6 max-w-4xl text-[40px] leading-[1.08] font-extrabold tracking-[-0.03em] md:text-[64px]">
              Tu equipo domina la norma en{" "}
              <span className="bg-gradient-to-r from-verde to-verde-vivo bg-clip-text text-transparent">cinco minutos al día</span>
            </h1>
            <p className="aparecer mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-texto-suave">
              Lecciones cortas, evaluaciones y métricas para que tus colaboradores aprendan la norma colombiana y los
              procedimientos de tu empresa. Tú llegas a la auditoría con la evidencia lista.
            </p>
            <div className="aparecer mt-9 flex flex-wrap justify-center gap-3">
              <BotonLink href="/registro" tamano="grande" className="shadow-elevada">
                Suscribir mi empresa <ArrowRight size={17} />
              </BotonLink>
              <BotonLink href="/ingresar" tamano="grande" variante="secundario">
                Ya tengo cuenta
              </BotonLink>
            </div>
            <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-texto-suave">
              {["14 días gratis", "Sin tarjeta para empezar", "Listo en minutos"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check size={15} className="text-verde" strokeWidth={3} /> {t}
                </li>
              ))}
            </ul>

            {/* Vista del producto */}
            <div className="relative mx-auto mt-16 max-w-5xl pb-20 lg:pb-28" aria-hidden="true">
              <div className="overflow-hidden rounded-2xl border border-borde bg-white shadow-flotante">
                <div className="flex items-center gap-2 border-b border-borde bg-fondo px-4 py-3">
                  <span className="size-2.5 rounded-full bg-borde" />
                  <span className="size-2.5 rounded-full bg-borde" />
                  <span className="size-2.5 rounded-full bg-borde" />
                  <span className="mx-auto rounded-md border border-borde bg-white px-16 py-1 text-[11px] text-gris-oscuro">diverley.valkiriacode.com/admin</span>
                </div>
                <div className="flex text-left">
                  <div className="hidden w-48 shrink-0 flex-col bg-navy-oscuro p-4 text-white sm:flex">
                    <Logo tamano={24} conTexto claro />
                    <div className="mt-6 space-y-1 text-xs">
                      {[
                        [LayoutDashboard, "Resumen", true],
                        [Users, "Colaboradores", false],
                        [BookOpen, "Temas", false],
                        [ClipboardCheck, "Evaluaciones", false],
                        [CreditCard, "Suscripción", false],
                        [Building2, "Empresa", false],
                      ].map(([I, t, a]) => {
                        const Icono = I as typeof Users;
                        return (
                          <div key={t as string} className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${a ? "bg-white/10 text-white" : "text-white/50"}`}>
                            <Icono size={13} /> {t as string}
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-auto rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                      <p className="text-[9px] tracking-[0.14em] text-white/45 uppercase">Código de la empresa</p>
                      <p className="font-titulo text-sm font-bold tracking-[0.2em] text-menta">ANDINA</p>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 bg-fondo p-5 md:p-6">
                    <p className="text-xs text-texto-suave">Constructora Andina S.A.S.</p>
                    <p className="font-titulo text-lg font-bold">Resumen del equipo</p>
                    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                      {[
                        ["Colaboradores", "86 / 100"],
                        ["Practicaron esta semana", "71"],
                        ["Avance de la ruta", "78 %"],
                        ["Promedio en evaluaciones", "88 %"],
                      ].map(([e, v]) => (
                        <div key={e} className="rounded-xl border border-borde bg-white p-3 shadow-tarjeta">
                          <p className="truncate text-[11px] text-texto-suave">{e}</p>
                          <p className="mt-1 font-titulo text-xl font-bold tracking-tight">{v}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 grid gap-3 md:grid-cols-[1.5fr_1fr]">
                      <div className="rounded-xl border border-borde bg-white p-4 shadow-tarjeta">
                        <p className="text-xs font-semibold">Actividad de los últimos 14 días</p>
                        <div className="mt-4 flex h-28 items-end gap-1.5">
                          {barras.map((b, i) => (
                            <span key={i} className={`flex-1 rounded-t ${i === barras.length - 1 ? "bg-verde" : "bg-verde/25"}`} style={{ height: `${b}%` }} />
                          ))}
                        </div>
                      </div>
                      <div className="rounded-xl border border-borde bg-white p-4 shadow-tarjeta">
                        <p className="text-xs font-semibold">Avance por área</p>
                        <div className="mt-3 space-y-3">
                          {[
                            ["HSEQ", 96, "bg-verde"],
                            ["Obra", 81, "bg-verde"],
                            ["Mantenimiento", 64, "bg-dorado"],
                            ["Almacén", 42, "bg-naranja"],
                          ].map(([a, v, c]) => (
                            <div key={a as string}>
                              <div className="mb-1 flex justify-between text-[11px]">
                                <span>{a}</span>
                                <span className="text-texto-suave">{v} %</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-gris">
                                <div className={`h-full rounded-full ${c}`} style={{ width: `${v}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-xl border border-borde bg-white p-4 shadow-tarjeta md:col-span-2 lg:col-span-1">
                        <p className="text-xs font-semibold">Colaboradores</p>
                        <ul className="mt-2 divide-y divide-borde text-[11px]">
                          {[
                            ["Laura Martínez", "HSEQ", "Preparado", "bg-verde-suave text-verde-oscuro"],
                            ["Andrés Pardo", "Obra", "Preparado", "bg-verde-suave text-verde-oscuro"],
                            ["Camila Rojas", "Mantenimiento", "Por reforzar", "bg-dorado-suave text-dorado-oscuro"],
                            ["Jorge Suárez", "Almacén", "Crítico", "bg-naranja-suave text-naranja-oscuro"],
                          ].map(([n, a, e, c]) => (
                            <li key={n} className="flex items-center gap-3 py-2">
                              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy text-[9px] font-bold text-white">
                                {n.split(" ").map((x) => x[0]).join("")}
                              </span>
                              <span className="min-w-0 flex-1 truncate font-medium">{n}</span>
                              <span className="hidden text-texto-suave sm:block">{a}</span>
                              <span className={`rounded-full px-2 py-0.5 font-semibold ${c}`}>{e}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* La mascota, asomada a un lado del panel */}
              <Image
                src="/marca/pose-completa.webp"
                alt=""
                width={715}
                height={1040}
                unoptimized
                priority
                className="pointer-events-none absolute bottom-6 -left-6 hidden h-[330px] w-auto drop-shadow-[0_18px_24px_rgb(11_33_73/0.25)] select-none lg:block xl:-left-36 xl:h-[380px] 2xl:-left-48"
              />

              {/* Tarjeta de lección */}
              <div className="flotar absolute -right-2 bottom-8 hidden w-64 rounded-2xl border border-borde bg-white p-4 text-left shadow-flotante lg:block xl:-right-10">
                <div className="mb-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gris">
                    <div className="h-full w-3/5 rounded-full bg-verde" />
                  </div>
                  <span className="text-[11px] font-medium text-texto-suave">3/5</span>
                </div>
                <p className="text-[10px] font-semibold tracking-[0.12em] text-verde uppercase">Trabajo en alturas</p>
                <p className="mt-1 font-titulo text-sm leading-snug font-bold">¿Desde qué altura se considera trabajo en alturas?</p>
                <div className="mt-3 space-y-1.5 text-xs font-medium">
                  <div className="rounded-lg border border-borde px-3 py-2">1,50 m</div>
                  <div className="flex items-center justify-between rounded-lg border border-verde bg-verde-suave px-3 py-2 text-verde-oscuro">
                    2,00 m <Check size={14} strokeWidth={3} />
                  </div>
                  <div className="rounded-lg border border-borde px-3 py-2">3,00 m</div>
                </div>
                <p className="mt-3 rounded-lg bg-verde-suave px-3 py-2 text-[11px] font-semibold text-verde-oscuro">¡Correcto! +2 XP</p>
              </div>

              {/* Racha */}
              <div className="flotar absolute -top-8 right-6 hidden items-center gap-3 rounded-2xl border border-borde bg-white px-4 py-3 text-left shadow-flotante [animation-delay:1.5s] lg:flex xl:-right-8">
                <span className="flex size-10 items-center justify-center rounded-xl bg-naranja-suave text-naranja">
                  <Flame size={20} fill="currentColor" />
                </span>
                <span>
                  <span className="block font-titulo text-base leading-tight font-bold">12 días</span>
                  <span className="block text-[11px] text-texto-suave">de racha</span>
                </span>
                <span className="ml-2 flex items-center gap-1 border-l border-borde pl-3 font-titulo text-sm font-bold text-dorado-oscuro">
                  <Star size={15} fill="currentColor" className="text-dorado" /> 480
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Normas */}
        <section className="border-y border-borde bg-fondo">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 py-7 md:flex-row md:gap-8">
            <p className="shrink-0 text-sm font-medium text-texto-suave">Temas de ejemplo basados en</p>
            <ul className="flex flex-wrap justify-center gap-2 md:justify-start">
              {normas.map((n) => (
                <li key={n} className="rounded-full border border-borde bg-white px-3 py-1 text-[13px] font-medium text-texto">
                  {n}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Funciones */}
        <section id="funciones" className="scroll-mt-16 py-24">
          <div className="mx-auto max-w-6xl px-5">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-verde uppercase">Funciones</p>
              <h2 className="mt-3 text-3xl leading-tight md:text-[40px]">Todo lo que necesitas para capacitar y demostrarlo</h2>
              <p className="mt-4 text-lg text-texto-suave">
                Una sola plataforma para crear el contenido, evaluar a tu equipo y tener el registro de quién aprendió qué.
              </p>
            </div>
            <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-borde bg-borde sm:grid-cols-2 lg:grid-cols-3">
              {funciones.map(({ i: Icono, t, d }) => (
                <div key={t} className="group bg-white p-7 transition-colors hover:bg-fondo">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-verde-suave text-verde transition-colors group-hover:bg-verde group-hover:text-white">
                    <Icono size={21} />
                  </span>
                  <h3 className="mt-5 text-[17px]">{t}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-texto-suave">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tipos de pregunta, para probarlos */}
        <section id="tipos" className="scroll-mt-16 border-t border-borde bg-fondo py-24">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-[0.14em] text-verde uppercase">Preguntas interactivas</p>
              <h2 className="mt-3 text-3xl leading-tight md:text-[40px]">Ocho formas de preguntar, todas configurables</h2>
              <p className="mt-4 text-lg text-texto-suave">
                Selección múltiple, arrastrar a los espacios, relacionar, clasificar y más. Tú escribes el enunciado, las opciones y la respuesta; la plataforma las revuelve y las califica.
              </p>
            </div>
            <div className="mt-14">
              <DemoPreguntas />
            </div>
          </div>
        </section>

        {/* La app en el celular */}
        <section id="app" className="relative scroll-mt-16 overflow-hidden bg-navy-oscuro py-24 text-white">
          <div className="cuadricula-clara absolute inset-0" />
          <div className="relative mx-auto max-w-6xl px-5">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-menta uppercase">En el celular y en el computador</p>
              <h2 className="mt-3 text-3xl leading-tight text-white md:text-[40px]">La capacitación va en el bolsillo de cada persona</h2>
              <p className="mt-4 text-lg text-white/65">Se instala desde esta página, sin tiendas, en Android, iPhone y computador. Cinco minutos al día, desde la obra, la planta o la oficina, incluso sin conexión.</p>
              <BotonInstalar className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-[15px] font-semibold text-navy transition-colors hover:bg-white/90" />
            </div>
            <div className="mt-14">
              <CelularDemo />
            </div>
          </div>
        </section>

        {/* Cómo funciona */}
        <section id="como-funciona" className="scroll-mt-16 border-b border-borde bg-fondo py-24">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-[0.14em] text-verde uppercase">Cómo funciona</p>
              <h2 className="mt-3 text-3xl leading-tight md:text-[40px]">De la suscripción al primer día de estudio</h2>
              <p className="mt-4 text-lg text-texto-suave">Tus colaboradores estudian desde el celular o el computador y solo ven los temas de tu empresa.</p>
            </div>
            <ol className="relative mt-16 grid gap-10 md:grid-cols-3 md:gap-8">
              {pasos.map(({ i: Icono, pose, t, d }, n) => (
                <li key={t} className="relative rounded-3xl border border-borde bg-white px-6 pt-8 pb-8 text-center shadow-tarjeta">
                  <span className="absolute top-5 left-5 flex size-8 items-center justify-center rounded-full bg-navy font-titulo text-sm font-bold text-white">{n + 1}</span>
                  <span className="relative mx-auto flex size-40 items-end justify-center rounded-full bg-gradient-to-b from-verde-suave to-casco-suave">
                    <Mascota pose={pose} alto={170} className="-mb-1" />
                    <span className="absolute -right-1 bottom-2 flex size-10 items-center justify-center rounded-xl border-2 border-white bg-verde text-white shadow-tarjeta">
                      <Icono size={19} />
                    </span>
                  </span>
                  <h3 className="mt-6 text-lg">{t}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-texto-suave">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Para quién */}
        <section className="py-24">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 lg:grid-cols-2">
            <div className="relative overflow-hidden rounded-3xl bg-navy-oscuro p-9 text-white md:p-11">
              <div className="cuadricula-clara absolute inset-0" />
              <div className="absolute -top-32 -right-32 size-80 rounded-full bg-verde-vivo/25 blur-[100px]" />
              <div className="relative">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-menta">
                  <LayoutDashboard size={13} /> Para el administrador
                </span>
                <h2 className="mt-5 text-[28px] leading-tight">Evidencia de capacitación lista para el auditor</h2>
                <ul className="mt-8 space-y-4">
                  {[
                    "Avance de cada colaborador y de cada área, al día.",
                    "Evaluaciones con tiempo, nota mínima e intentos.",
                    "Acierto por pregunta para saber qué reforzar.",
                    "Alta, edición y baja de colaboradores según tu plan.",
                  ].map((t) => (
                    <li key={t} className="flex gap-3 text-[15px] text-white/80">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-verde-vivo/20 text-menta">
                        <Check size={13} strokeWidth={3} />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-3xl border border-borde bg-fondo p-9 md:p-11">
              <Mascota pose="celebra" alto={150} className="absolute right-5 bottom-0 hidden opacity-95 sm:block" />
              <span className="inline-flex items-center gap-2 rounded-full border border-verde/20 bg-verde-suave px-3 py-1 text-xs font-medium text-verde-oscuro">
                <MonitorSmartphone size={13} /> Para tus colaboradores
              </span>
              <h2 className="mt-5 text-[28px] leading-tight">Aprender se siente como jugar</h2>
              <ul className="mt-8 space-y-4 sm:pr-32">
                {[
                  "Lecciones de cinco minutos con respuesta inmediata y la norma que la sustenta.",
                  "Racha y meta diaria para practicar un poco cada día.",
                  "Liga semanal para compararse con los compañeros.",
                  "Calificaciones, avance y certificados siempre a la mano.",
                ].map((t) => (
                  <li key={t} className="flex gap-3 text-[15px] text-texto-suave">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-verde-suave text-verde">
                      <Check size={13} strokeWidth={3} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Cifras del producto */}
          <div className="mx-auto mt-6 max-w-6xl px-5">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-borde bg-borde md:grid-cols-4">
            {[
              ["5 min", "dura una lección"],
              ["8", "tipos de pregunta"],
              ["7", "temas de ejemplo listos"],
              ["14 días", "de prueba gratis"],
            ].map(([v, e]) => (
              <div key={e} className="bg-white px-6 py-7 text-center">
                <dt className="sr-only">{e}</dt>
                <dd>
                  <span className="block font-titulo text-3xl font-extrabold tracking-tight text-navy">{v}</span>
                  <span className="mt-1 block text-sm text-texto-suave">{e}</span>
                </dd>
              </div>
            ))}
          </dl>
          </div>
        </section>

        {/* Planes */}
        <section id="planes" className="scroll-mt-16 border-t border-borde bg-fondo py-24">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-[0.14em] text-verde uppercase">Planes</p>
              <h2 className="mt-3 text-3xl leading-tight md:text-[40px]">Un plan según el tamaño de tu equipo</h2>
              <p className="mt-4 text-lg text-texto-suave">Pagas por el número de colaboradores que pueden estudiar. Cambia de plan cuando quieras.</p>
            </div>
            <Planes />
          </div>
        </section>

        {/* Preguntas */}
        <section id="preguntas" className="scroll-mt-16 border-t border-borde py-24">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[1fr_1.6fr]">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-verde uppercase">Preguntas frecuentes</p>
              <h2 className="mt-3 text-3xl leading-tight">Lo que suelen preguntarnos</h2>
            </div>
            <div className="divide-y divide-borde border-y border-borde">
              {preguntas.map(({ p, r }) => (
                <details key={p} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-titulo text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                    {p}
                    <ChevronDown size={19} className="shrink-0 text-gris-oscuro transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="pr-10 pb-5 text-[15px] leading-relaxed text-texto-suave">{r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Llamado final */}
        <section className="px-5 pb-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-navy-oscuro px-8 py-16 text-center text-white md:py-20">
            <div className="cuadricula-clara absolute inset-0" />
            <div className="absolute -bottom-48 left-1/2 size-[560px] -translate-x-1/2 rounded-full bg-verde-vivo/30 blur-[120px]" />
            <Mascota pose="saludo" alto={230} className="absolute bottom-0 left-10 hidden lg:block" />
            <Mascota pose="escudo" alto={230} className="absolute right-10 bottom-0 hidden lg:block" />
            <div className="relative">
              <Mascota pose="celebra" alto={120} className="mx-auto mb-5 lg:hidden" />
              <h2 className="mx-auto max-w-2xl text-3xl leading-tight md:text-[40px]">Empieza hoy a capacitar a tu equipo</h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">Prueba DiverLey 14 días con tu equipo. Sin tarjeta para empezar.</p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <BotonLink href="/registro" tamano="grande" className="!bg-white !text-navy hover:!bg-white/90">
                  Suscribir mi empresa <ArrowRight size={17} />
                </BotonLink>
                <Link href="/ingresar" className="inline-flex h-12 items-center rounded-xl border border-white/20 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white/10">
                  Ingresar
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-borde bg-fondo">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <Logo tamano={32} conTexto />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-texto-suave">
              Capacitación en seguridad, salud en el trabajo y ambiente para empresas, con la dinámica de un juego.
            </p>
            <p className="mt-4 flex max-w-sm items-start gap-2 text-xs leading-relaxed text-texto-suave">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-verde" />
              Las preguntas normativas las revisa un profesional SST con licencia.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Producto</p>
            <ul className="mt-4 space-y-2.5 text-sm text-texto-suave">
              <li>
                <a href="#funciones" className="hover:text-texto">
                  Funciones
                </a>
              </li>
              <li>
                <a href="#como-funciona" className="hover:text-texto">
                  Cómo funciona
                </a>
              </li>
              <li>
                <a href="#planes" className="hover:text-texto">
                  Planes
                </a>
              </li>
              <li>
                <a href="#preguntas" className="hover:text-texto">
                  Preguntas frecuentes
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Cuenta</p>
            <ul className="mt-4 space-y-2.5 text-sm text-texto-suave">
              <li>
                <Link href="/ingresar" className="hover:text-texto">
                  Ingresar
                </Link>
              </li>
              <li>
                <Link href="/registro" className="hover:text-texto">
                  Suscribir mi empresa
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-borde">
          <p className="mx-auto max-w-6xl px-5 py-5 text-xs text-texto-suave">© DiverLey. Todos los derechos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
