import { NextResponse, type NextRequest } from "next/server";

// La API en Go. El navegador llama a /api en el mismo dominio y aquí se
// reenvía, así la cookie de sesión es del mismo sitio. API_URL se lee en cada
// petición (no queda fija en el build): en Coolify cada recurso apunta a su
// propia API por el nombre de contenedor, por ejemplo http://api-<id>:8080.
function apiURL() {
  return process.env.API_URL || "http://localhost:8080";
}

// Sin cookie de sesión, el panel y la app mandan a ingresar. La API en Go
// valida el token y el rol en cada petición; esto solo evita mostrar
// pantallas vacías.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.rewrite(new URL(pathname + search, apiURL()));
  }
  if (pathname === "/plataforma/ingresar") return NextResponse.next();
  if (!request.cookies.has("diverley_sesion")) {
    const destino = pathname.startsWith("/plataforma") ? "/plataforma/ingresar" : "/ingresar";
    return NextResponse.redirect(new URL(destino, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/admin/:path*", "/app/:path*", "/plataforma/:path*"],
};
