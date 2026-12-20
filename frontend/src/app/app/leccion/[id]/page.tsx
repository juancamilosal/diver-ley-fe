"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Cargando } from "@/components/ui";

// Dirección anterior de las lecciones. La pantalla vive en /app/leccion?id=…,
// que es una sola página y por eso se puede abrir sin conexión.
export default function LeccionAnterior() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => router.replace(`/app/leccion?id=${id}`), [id, router]);
  return <Cargando />;
}
