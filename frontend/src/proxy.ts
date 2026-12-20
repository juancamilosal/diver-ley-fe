import { NextResponse, type NextRequest } from "next/server";

// Sin cookie de sesión, el panel y la app mandan a ingresar. La API en Go
// valida el token y el rol en cada petición; esto solo evita mostrar
// pantallas vacías.
export function proxy(request: NextRequest) {
  if (!request.cookies.has("diverley_sesion")) {
    return NextResponse.redirect(new URL("/ingresar", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/app/:path*"],
};
