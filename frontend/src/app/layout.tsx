import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fuentes de la marca (licencia OFL), las mismas de la app móvil.
const rubik = localFont({
  src: "../fonts/Rubik.ttf",
  variable: "--fuente-rubik",
  weight: "300 900",
});
const nunito = localFont({
  src: "../fonts/NunitoSans.ttf",
  variable: "--fuente-nunito",
  weight: "200 1000",
});

export const metadata: Metadata = {
  title: {
    default: "Diver_Ley · Capacitación HSEQ que se juega",
    template: "%s · Diver_Ley",
  },
  description:
    "Capacitación HSEQ con lecciones cortas, rachas y ligas. Tu equipo aprende la norma y los procedimientos de tu empresa en cinco minutos al día.",
  icons: { icon: "/icono.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${rubik.variable} ${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
