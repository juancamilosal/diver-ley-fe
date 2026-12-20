import type { MetadataRoute } from "next";

// Datos para instalar la web como app (sin tiendas). Abre en la ruta del
// colaborador; si quien entra es administrador, la app lo lleva a su panel.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DiverLey",
    short_name: "DiverLey",
    description: "Capacitación en seguridad, salud y ambiente: cinco minutos al día.",
    lang: "es",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/iconos/icono-adaptable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
