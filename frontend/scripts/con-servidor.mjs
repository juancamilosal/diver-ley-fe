// Levanta la web en http://localhost:3000 y reenvía /api a API_URL.
// Por defecto usa la API local (http://localhost:8080), con su propia base.
// Para usar una API publicada hay que pedirlo a propósito:
//   API_URL=https://diverley-pruebas.valkiriacode.com npm run servidor
// Ojo: las APIs publicadas (producción y pruebas) usan la base REAL de producción.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const API_URL = process.env.API_URL || "http://localhost:8080";
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const remota = !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(API_URL);

console.log(`\nWeb local en http://localhost:3000 con la API de ${API_URL}`);
if (remota) {
  console.log("OJO: esa API usa la base REAL de producción. Lo que hagas aquí (registros,");
  console.log("empresas, pagos) queda en los datos reales.\n");
} else {
  console.log("La API local debe estar corriendo (ver README, \"Correr en local\").\n");
}

const hijo = spawn(process.execPath, [next, "dev"], { stdio: "inherit", env: { ...process.env, API_URL } });
hijo.on("exit", (codigo) => process.exit(codigo ?? 0));
