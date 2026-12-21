import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AvisoPruebas } from "@/components/AvisoPruebas";
import { RegistrarApp } from "@/components/Instalar";
import "./globals.css";

// Fuentes (licencia OFL): Plus Jakarta Sans para títulos e Inter para el texto.
const titulo = localFont({
  src: "../fonts/PlusJakartaSans.woff2",
  variable: "--fuente-titulo",
  weight: "200 800",
});
const texto = localFont({
  src: "../fonts/Inter.woff2",
  variable: "--fuente-texto",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: {
    default: "DiverLey · Capacitación HSEQ que se juega",
    template: "%s · DiverLey",
  },
  description:
    "Capacitación HSEQ con lecciones cortas, rachas y ligas. Tu equipo aprende la norma y los procedimientos de tu empresa en cinco minutos al día.",
  icons: { icon: "/icono.png", apple: "/apple-icono.png" },
  appleWebApp: { capable: true, title: "DiverLey", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${titulo.variable} ${texto.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AvisoPruebas />
        {children}
        <RegistrarApp />
      </body>
    </html>
  );
}
