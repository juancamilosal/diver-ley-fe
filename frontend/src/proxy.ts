import { NextResponse, type NextRequest } from "next/server";

// Sin cookie de sesión, el panel y la app mandan a ingresar. La API en Go
// valida el token y el rol en cada petición; esto solo evita mostrar
// pantallas vacías.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/plataforma/ingresar") return NextResponse.next();
  if (!request.cookies.has("diverley_sesion")) {
    const destino = pathname.startsWith("/plataforma") ? "/plataforma/ingresar" : "/ingresar";
    return NextResponse.redirect(new URL(destino, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/app/:path*", "/plataforma/:path*"],
};
