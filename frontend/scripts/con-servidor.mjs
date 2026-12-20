// Levanta la web en http://localhost:3000 usando la API del servidor publicado.
// Uso: npm run servidor  (o con otra API: API_URL=https://otra.url npm run servidor)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const API_URL = process.env.API_URL || "https://diverley.valkiriacode.com";
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");

console.log(`\nWeb local en http://localhost:3000 con la API de ${API_URL}`);
console.log("Ojo: lo que cambies aquí se guarda en los datos reales del servidor.\n");

const hijo = spawn(process.execPath, [next, "dev"], { stdio: "inherit", env: { ...process.env, API_URL } });
hijo.on("exit", (codigo) => process.exit(codigo ?? 0));
