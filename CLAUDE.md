# Diver_Ley web

- Se responde en español. Textos, código y comentarios también en español.
- Monorepo: `backend/` en Go y `frontend/` en Next.js 16. Detalles en `README.md`.
- Las reglas del juego deben coincidir con la app móvil (`juancamilosal/diver_ley`). Si cambian allá, se cambian en `backend/internal/juego` y en `frontend/src/lib/sesionLeccion.ts`.
- Todo dato del administrador y del colaborador se filtra por `empresa_id` de la sesión. La única excepción es el panel de la plataforma (`/api/plataforma`, solo para el dueño).
- Antes de cada commit:
  - `go vet ./...`;
  - `go test ./...` (con `DATABASE_URL_PRUEBA`);
  - `npx tsc --noEmit`;
  - `npx eslint src pruebas`;
  - `npm test`;
  - actualizar el `README.md`.
- Nunca pedir ni pegar tokens en el chat ni subirlos al repositorio.
- No subir datos reales de trabajadores ni de clientes.
- No crear PR salvo que se pida.
