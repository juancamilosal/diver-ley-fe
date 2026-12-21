# Diver_Ley web

Versión web de Diver_Ley (la app móvil está en `juancamilosal/diver_ley`). Sirve para:

- **Empresas:** se suscriben con sus datos (razón social, NIT de 9 números sin dígito de verificación, sector, ciudad), eligen un plan
  según el número de colaboradores y lo administran.
- **Administrador** (quien paga):
  - ve el resumen, los colaboradores con su avance y las métricas de evaluaciones;
  - crea, edita, desactiva y elimina colaboradores;
  - crea los temas de estudio con sus lecciones y preguntas;
  - crea evaluaciones con tiempo, nota mínima, intentos y fecha límite, y ve sus resultados;
  - ve y cambia la suscripción.
- **Colaboradores:**
  - estudian con la misma dinámica que la app móvil: ruta de lecciones, XP, racha, meta diaria y certificados por tema;
  - presentan evaluaciones;
  - ven sus calificaciones;
  - se comparan con sus compañeros en la liga semanal, el histórico y por áreas.

  Solo ven los temas de su empresa.

## Estructura

```
backend/   API en Go (net/http, pgx, PostgreSQL, JWT)
  cmd/api        servidor
  cmd/semilla    empresa de demostración
  internal/api        rutas y lógica de cada pantalla
  internal/juego      reglas del juego (XP, racha, niveles, calificación)
  internal/plantilla  contenido de ejemplo tomado de la app móvil
  internal/pagos      pasarela de pagos: Mercado Pago (Checkout Pro) o simulada
  internal/cobro      cuenta de cobro en PDF de cada pago aprobado
  internal/db         conexión y migraciones (se aplican al arrancar)
frontend/  web en Next.js 16 (App Router, Tailwind 4; fuentes Plus Jakarta Sans e Inter)
  src/app/            páginas: inicio, registro, ingresar, /admin y /app
  src/components/     componentes de interfaz
  src/lib/            cliente de la API, formatos y la sesión de lección
```

El navegador llama a `/api/*` en el mismo dominio y Next lo reenvía a la API (`API_URL`). El reenvío
está en `src/proxy.ts` y lee `API_URL` al correr, no al compilar: la misma imagen sirve para cualquier
API.
La sesión va en la cookie `diverley_sesion` (httpOnly). La app móvil puede usar el mismo
token con `Authorization: Bearer`.

## Correr la web en local sin Go ni Docker

Solo hace falta Node 22 (https://nodejs.org/).

- **Windows:** doble clic en `iniciar-con-servidor.bat`.
- **Mac:** doble clic en `iniciar-con-servidor.command` (la primera vez: clic derecho > Abrir).
- **Desde la terminal:** `cd frontend && npm install && npm run servidor`.

La web queda en http://localhost:3000 y reenvía `/api` a `API_URL`. **Por defecto es la API local**
(`http://localhost:8080`, ver [Correr en local](#correr-en-local)), con su propia base.

Antes el valor por defecto era https://diverley.valkiriacode.com: por eso una empresa registrada desde
`localhost:3000` quedó en la base de producción. Para usar una API publicada hay que pedirlo a
propósito, sabiendo que **producción y pruebas usan la base real**:

```bash
API_URL=https://diverley-pruebas.valkiriacode.com npm run servidor
```

- Usar Chrome, Edge o Firefox: la cookie de sesión del servidor es solo HTTPS y Safari no la
  acepta en `localhost`.
- La API del servidor debe tener la misma versión que la web local (dar Redeploy en Coolify).

## Correr en local

Requisitos: Go 1.26, Node 22 y PostgreSQL.

```bash
createdb diverley
```

```bash
cd backend && DATABASE_URL=postgres://postgres@localhost:5432/diverley?sslmode=disable go run ./cmd/api
```

```bash
cd backend && DATABASE_URL=postgres://postgres@localhost:5432/diverley?sslmode=disable go run ./cmd/semilla
```

```bash
cd frontend && npm install && npm run dev
```

La web queda en http://localhost:3000 y la API en http://localhost:8080.

### Variables de la API

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL. Si falta, la API usa la base `db` con `POSTGRES_PASSWORD`. En `docker-compose.yml` ya va armada; en el recurso de pruebas apunta a la base de producción (ver abajo). |
| `JWT_SECRETO` | Secreto de las sesiones. Obligatorio con `ENTORNO=produccion`. |
| `PUERTO` | Puerto (8080 por defecto). |
| `COOKIE_SEGURA` | `true` en producción (solo HTTPS). |
| `PLATAFORMA_CORREO` y `PLATAFORMA_CLAVE` | Administrador de la plataforma. Al arrancar, la API lo crea o le pone esa clave (mínimo 8 caracteres). |
| `CONFIAR_PROXY` | `true` si la API está detrás de la web o de un proxy (usa `X-Forwarded-For` para el límite de intentos de ingreso). |
| `URL_PUBLICA` | Dirección de la web, por ejemplo `https://diverley.valkiriacode.com`. Obligatoria con Mercado Pago. |
| `MP_ACCESS_TOKEN` | Access Token de Mercado Pago (de prueba o de producción). Sin él los pagos son simulados y se aprueban solos. |
| `SITIO_PRUEBAS` | `true` solo en el servicio de pruebas: la web muestra la franja "Sitio de pruebas · los pagos no son reales". |
| `MP_SECRETO_WEBHOOK` | Clave secreta de los webhooks de Mercado Pago, para revisar la firma de cada aviso. |
| `COBRO_NOMBRE`, `COBRO_DOCUMENTO` | Quien cobra, para la cuenta de cobro en PDF. Sin los dos no se emiten. |
| `COBRO_CIUDAD`, `COBRO_DIRECCION`, `COBRO_TELEFONO`, `COBRO_CORREO`, `COBRO_NOTA` | Opcionales, para la cuenta de cobro. |

### Demo (después de `cmd/semilla`)

Los datos de la demo son inventados.

- **Administrador:** `admin@andina.demo` / `Demo12345`.
- **Colaborador:**
  - código de empresa `ANDINA`;
  - documento `1020345678` (Andrés Gómez) o cualquiera de los otros 9;
  - clave `Demo12345`.

### Con Docker

Copia `.env.ejemplo` como `.env` y cambia los valores.

En el computador propio (web en http://localhost:3000):

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

Para cargar la empresa de demostración, con los contenedores arriba:

```bash
docker compose exec api /app/semilla
```

En un servidor:

```bash
docker compose up --build -d
```

La web escucha en el puerto 3000 dentro de la red de Docker y no publica puertos en el
servidor: el proxy (Coolify, Caddy…) enruta el dominio a ella. Con `COOKIE_SEGURA=true` hay que
servirla con HTTPS.

### En Coolify

1. Crear un recurso nuevo desde el repositorio de GitHub, rama `main`, tipo **Docker Compose**.
2. En las variables, definir `POSTGRES_PASSWORD` y `JWT_SECRETO` (valores largos y aleatorios).
3. Asignar el dominio al servicio `web` con el puerto: `https://diverley.valkiriacode.com:3000`.
4. Desplegar. La API crea las tablas al arrancar.
5. Para cobrar con Mercado Pago, agregar `URL_PUBLICA`, `MP_ACCESS_TOKEN`, `MP_SECRETO_WEBHOOK` y
   los `COBRO_*` (ver [Pagos con Mercado Pago](#pagos-con-mercado-pago)) y volver a desplegar.

#### Recurso de pruebas

Producción y pruebas son dos recursos Docker Compose distintos, ambos con **"Connect to predefined
Coolify network" apagado**:

| | Producción | Pruebas |
|---|---|---|
| Rama | `main` | `develop` |
| Dominio | https://diverley.valkiriacode.com (servicio `web`) | https://diverley-pruebas.valkiriacode.com (servicio `web-pruebas`) |
| Docker compose location | `/docker-compose.yml` | `/docker-compose.pruebas.yml` |
| Servicios | `db`, `api`, `web` (contenedores `<servicio>-joynemprxq4dtpjx8k2sq5rv`) | `api-pruebas`, `web-pruebas` (sin base) |
| Base | la suya (`db`) | la de producción |
| Mercado Pago | llaves de producción | llaves de prueba |

`docker-compose.pruebas.yml` no tiene servicio `db`:

- `api-pruebas` se une, además de a su red, a la red de Docker de producción
  (`joynemprxq4dtpjx8k2sq5rv`, externa) para alcanzar el contenedor `db-joynemprxq4dtpjx8k2sq5rv`.
- `web-pruebas` llama a la API por `http://api-pruebas:8080`, fijo en el compose, en el build y al
  correr.
- Los servicios se llaman distinto a los de producción para que nada choque en esa red.
- Producción debe estar desplegada antes: si su red no existe, pruebas no arranca.

Variables del recurso de pruebas en Coolify:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | `postgres://postgres:<POSTGRES_PASSWORD de producción>@db-joynemprxq4dtpjx8k2sq5rv:5432/diverley?sslmode=disable` (obligatoria) |
| `JWT_SECRETO` | obligatoria; si es igual al de producción, la sesión sirve en los dos sitios |
| `PLATAFORMA_CORREO`, `PLATAFORMA_CLAVE` | las del dueño |
| `URL_PUBLICA` | `https://diverley-pruebas.valkiriacode.com` (es el valor por defecto) |
| `MP_ACCESS_TOKEN`, `MP_SECRETO_WEBHOOK` | las de **prueba** de Mercado Pago |
| `SITIO_PRUEBAS` | `true` (es el valor por defecto) |
| `COBRO_*` | las mismas de producción |

- Si la clave tiene caracteres como `@`, `/`, `:` o `#`, va escapada en la URL (`%40`, `%2F`, `%3A`,
  `%23`).
- Pruebas ya no usa `POSTGRES_PASSWORD` ni `API_URL`: se pueden borrar de ese recurso.
- Producción no cambia: sigue con `docker-compose.yml` y sus variables de siempre.

## Pruebas

```bash
cd backend && go vet ./... && go test ./...
```

Las pruebas de la API necesitan una base vacía y desechable:
`DATABASE_URL_PRUEBA=postgres://…/diverley_prueba`. Sin esa variable se omiten.
La prueba borra y vuelve a crear el esquema.

```bash
cd frontend && npx tsc --noEmit && npx eslint src pruebas && npm test && npm run build
```

## Panel de la plataforma

Para el dueño de Diver_Ley: entra en `/plataforma/ingresar` (o en `/ingresar` como administrador)
con `PLATAFORMA_CORREO` y `PLATAFORMA_CLAVE`.

- **Resumen:** empresas por estado, colaboradores, ingreso mensual de las activas, lo cobrado y
  las suscripciones que vencen en 15 días.
- **Empresas:** lista con plan, estado, vencimiento, cupo y actividad. Se crean (con su
  administrador), se editan y se eliminan con todo lo suyo.
- **Suscripción de cada empresa:** plan, estado, periodo y fecha de vencimiento a mano, con
  atajos (14 días, 1 mes, 3 meses, 1 año, vencer hoy) y la opción de registrar un pago recibido.
- **Usuarios:** administradores y colaboradores de todas las empresas; se crean, se editan, se
  desactivan, se les genera una contraseña temporal y se eliminan. Una empresa no se puede quedar
  sin administrador activo.
- **Pagos:** todos los pagos de todas las empresas.

Es la única parte que no se filtra por `empresa_id`. Su sesión no sirve en `/admin` ni en `/app`, y
la de una empresa no sirve en `/api/plataforma`. Tabla: `administradores_plataforma`
(migración `003_plataforma.sql`).

## Reglas del juego (iguales a la app móvil)

- **Tipos de pregunta (8):** opción única, verdadero o falso, completar la frase, ordenar pasos,
  selección múltiple, arrastrar a los espacios, relacionar parejas y clasificar en grupos.
  Sirven en las lecciones y en las evaluaciones, y se configuran en el editor del administrador
  (con vista previa).
  - Modelo: `opciones`, `correcta` (opción única, verdadero o falso y completar), `correctas`
    (lista: las opciones correctas, el orden, la palabra de cada espacio `___`, la pareja o el
    grupo de cada opción) y `grupos` (parejas o nombres de los grupos).
  - La respuesta es una lista con la misma forma que `correctas`. Se califica todo o nada.
  - Las reglas están en `backend/internal/juego` y en `frontend/src/lib/preguntas.ts`; la
    migración es `002_tipos_de_pregunta.sql`.
  - Los temas de ejemplo traen una pregunta de cada tipo nuevo (`plantilla/interactivas.json`).
  - El simulacro de ejemplo ("Simulacro de auditoría SST") mezcla los ocho tipos: 23 preguntas
    y 15 minutos. Toma `simulacro.json` de la app móvil (sin cambios) y le aplica
    `plantilla/simulacro_interactivas.json`, donde cada pregunta dice a cuál `reemplaza` o
    `despues` de cuál va. Las empresas que ya lo importaron conservan el anterior.
  - **La app móvil todavía no muestra los cuatro tipos nuevos.**
- **Página de inicio:** demostración para responder los ocho tipos (`DemoPreguntas`) y un
  celular con las pantallas de la app, que cambian solas o al tocarlas (`CelularDemo`).
- **XP de lección:** 5 + 2 por pregunta acertada al primer intento + 5 si no hubo errores.
  Las preguntas falladas vuelven al final.
- **XP de evaluación:** 2 por acierto + 10 si aprueba.
- **Meta diaria:** 30 XP.
- **Racha:** se cuentan días de Bogotá y se pierde tras más de un día sin practicar.
- **Niveles:** preparado (≥ 85 %), por reforzar (≥ 60 %) y crítico.
- **Liga:** semanal, de lunes a domingo, solo entre colaboradores de la misma empresa.
- **Evaluaciones:**
  - Se califican en el servidor.
  - Cada intento guarda las preguntas y opciones barajadas, y el colaborador nunca recibe la respuesta correcta mientras presenta.
  - Al pasar el tiempo, el intento se cierra solo.

## API

Todas las rutas empiezan por `/api`. Las respuestas son JSON y los errores llegan como
`{"error": "mensaje"}`.

- **Pública:**
  - `GET salud`, `GET planes`, `POST registro` (con `pagarAhora` devuelve `pagoUrl`);
  - `GET pagos/config` (pasarela activa) y `POST pagos/mercadopago` (webhook);
  - `POST auth/ingresar` (correo y clave);
  - `POST auth/ingresar-codigo` (código de empresa, documento y clave);
  - `POST auth/salir`.
- **Con sesión:** `GET yo`, `PUT yo/clave`.
- **Administrador (`admin/…`):**
  - `resumen`, `empresa`;
  - `suscripcion` (con `pagar` y `cancelar`);
  - `pagos/{id}/verificar` y `pagos/{id}/cuenta-cobro` (PDF);
  - `colaboradores` (CRUD y `{id}/clave`);
  - `temas` (CRUD e `importar-ejemplo`);
  - `evaluaciones` (CRUD, `importar-ejemplo` y `{id}/resultados`).
- **Colaborador (`app/…`):**
  - `ruta`, `lecciones/{id}`, `lecciones/{id}/completar`;
  - `evaluaciones`, `evaluaciones/{id}/iniciar`;
  - `intentos/{id}`, `intentos/{id}/enviar`;
  - `ranking?periodo=semana|total`, `perfil`.

  Si la suscripción de la empresa venció, responde 402.

Para conectar la app móvil basta con ingresar por `auth/ingresar-codigo`, guardar el
`token` que devuelve y mandar las rutas `app/…` con `Authorization: Bearer <token>`.

## Pendiente

- **Cobro automático** de cada periodo con tarjeta guardada (suscripciones de Mercado Pago). Hoy se paga
  cada periodo desde Suscripción.
- **Factura electrónica** (Alegra, Siigo u otro) si quien cobra pasa a estar obligado a facturar.
- **Precios definitivos.** Los de los planes son de ejemplo.
- **Correos:** bienvenida, clave temporal, vencimiento y recordatorios de evaluación.
- **Conectar la app móvil a esta API.** Hoy usa contenido local.
- **Reporte PDF de evidencias** de capacitación por colaborador, para auditorías.
- **Revisión del contenido de ejemplo** por un profesional en SST con licencia.

## Marca

El logo y la mascota están en `frontend/public/marca/`:

- `icono.png`: el escudo con el libro, el visto bueno y el casco. Lo usa el componente `Logo`, que escribe el nombre en dos colores ("Diver" azul y "Ley" verde).
- `pose-*.webp`: la mascota en nueve poses (`completa`, `saludo`, `tableta`, `celebra`, `libro`, `portatil`, `brazos`, `corre` y `escudo`). Se usan con el componente `Mascota` de `components/ui.tsx`.
- Los colores del tema (`globals.css`) salen del logo: azul `#0b2149`, verde `#0a8a43` y amarillo del casco `#fbbc05`.
- En pantalla el nombre se escribe **DiverLey**, como en el logo.

La mascota aparece en la portada, el ingreso, el registro, los estados vacíos, el final de la lección y la página de "no existe".

## App instalable (sin tiendas)

La web se instala como app desde el navegador (PWA): queda con su ícono, abre a pantalla completa y entra directo a la ruta del colaborador.

- **Instalar:** botón "Instalar la app" en la portada, el ingreso, la ruta y el perfil del colaborador (`components/Instalar.tsx`). En Android y en el computador abre la instalación del navegador; en iPhone muestra los pasos (Safari → Compartir → Agregar a inicio).
- **Archivos:** `src/app/manifest.ts` (nombre, colores e íconos de `public/iconos/`) y `public/sw.js` (service worker, solo se registra en producción).
- **Sin conexión:** al abrir la ruta con internet se descargan las pestañas del colaborador y hasta 12 lecciones abiertas. Sin internet se pueden hacer esas lecciones; al terminar quedan en el celular (`lib/pendientes.ts`) y se envían solas al volver la conexión. Las evaluaciones sí necesitan internet.
- La lección vive en `/app/leccion?id=…` (una sola página) para poder abrirla sin conexión; `/app/leccion/<id>` redirige ahí.
- Al cerrar sesión se borran los datos guardados en el dispositivo.
- Al cambiar `sw.js` de forma que las copias viejas no sirvan, se sube `VERSION`.
- En el celular, el colaborador navega con la barra de abajo (Aprender, Evaluaciones, Liga y Perfil), igual que en la app móvil.

## Contraseña provisional

La contraseña que pone el administrador al crear un colaborador (o al restablecerla), y la que pone el dueño de la plataforma a cualquier usuario, es **provisional** (`usuarios.clave_provisional`, migración 005). Al ingresar, la persona ve "Crea tu propia contraseña" (`components/CrearClave.tsx`) y no puede seguir hasta crearla. En ese paso no se pide la contraseña actual y la nueva debe ser distinta. Después, cambiarla desde el perfil sí pide la actual.

## Pagos con Mercado Pago

- **Cómo se paga:** con Checkout Pro. El administrador elige el plan y va a la página de Mercado Pago
  (tarjeta, PSE o efectivo). Los datos de la tarjeta nunca pasan por este servidor.
- **Al registrarse con "Pagar ahora":** la empresa queda creada en prueba gratis y el plan se activa
  cuando se aprueba el pago.
- **Cómo se confirma:** Mercado Pago avisa a `POST /api/pagos/mercadopago` y, al volver, la web pide
  `admin/pagos/{id}/verificar`. En los dos casos la API consulta el pago en Mercado Pago con el token;
  nunca confía en lo que diga el navegador ni el aviso.
- **Controles:**
  - el valor y la moneda (COP) deben coincidir con el cobro;
  - cada pago extiende la suscripción una sola vez, aunque el aviso llegue repetido;
  - los avisos de pagos que no son de DiverLey se ignoran;
  - un reembolso queda marcado, pero la suscripción la ajusta el dueño en el panel.
- **Si un aviso no llegó:** al abrir Suscripción se revisan los pagos pendientes de los últimos 3 días.
- **Renovación:** renovar el mismo plan vigente suma desde el final del periodo; cambiar de plan o pagar
  después de la prueba empieza ese día.
- **Cuenta de cobro:**
  - cada pago aprobado recibe un número consecutivo (`numero_cobro`, migración 006);
  - el PDF sale en Suscripción y en el panel de la plataforma (`internal/cobro`), con los datos de
    `COBRO_*`;
  - no es una factura electrónica.
- **Configuración en Mercado Pago Developers:**
  1. Crear una aplicación (Checkout Pro) en "Tus integraciones".
  2. Copiar el Access Token de prueba o de producción a `MP_ACCESS_TOKEN`.
  3. En Webhooks, poner la URL `https://diverley.valkiriacode.com/api/pagos/mercadopago`, marcar el
     evento "Pagos" y copiar la clave secreta a `MP_SECRETO_WEBHOOK`.
- **Ambientes:** dos servicios en Coolify, con el mismo código y distintas variables.
  - **Pruebas** (rama `develop`, `https://diverley-pruebas.valkiriacode.com`): **comparte la base con
    producción** (`DATABASE_URL` apunta a ella; ver [Recurso de pruebas](#recurso-de-pruebas)), llaves de **prueba**, webhook en modo prueba y
    `SITIO_PRUEBAS=true`. Se paga con el comprador y las tarjetas de prueba de Mercado Pago.
  - Los pagos del servicio de pruebas quedan con `prueba = true` (migración 007): se ven con la marca
    "prueba", su cuenta de cobro dice "documento de prueba, sin validez" y no toma número del
    consecutivo, no se suman a los ingresos, y cada servicio solo procesa sus propios pagos.
  - Ojo: lo que se haga en pruebas cambia los datos reales (por ejemplo, un pago de prueba activa el plan
    de esa empresa), y las migraciones de `develop` se aplican a la base real al desplegar pruebas.
    Probar con empresas de prueba.
  - **Producción** (rama `main`, `https://diverley.valkiriacode.com`): llaves de **producción** y
    webhook en modo productivo. Pagos reales.
  - Los cambios se prueban en `develop` y pasan a `main` cuando se aprueban.
- **Pruebas locales:** sin `MP_ACCESS_TOKEN` la pasarela es **simulada**: aprueba el pago al instante y
  se entra de una vez, sin pasar por Mercado Pago. `go test` prueba el flujo completo contra un Mercado
  Pago falso (`internal/api/pagos_test.go`).
- **Mercado Pago de prueba en local:** correr la API con las llaves de **prueba** y la dirección local:

  ```bash
  cd backend && DATABASE_URL=postgres://postgres@localhost:5432/diverley?sslmode=disable \
    URL_PUBLICA=http://localhost:3000 SITIO_PRUEBAS=true MP_ACCESS_TOKEN=<llave de prueba> go run ./cmd/api
  ```

  Con Docker, lo mismo va en el `.env` (`URL_PUBLICA=http://localhost:3000`, `MP_ACCESS_TOKEN`,
  `SITIO_PRUEBAS=true`). Mercado Pago no puede avisar a `localhost` ni volver solo a una dirección
  http: después de pagar se toca "Volver al sitio" y la página de suscripción confirma el pago
  consultando a Mercado Pago.
- Con una llave `TEST-...` la API manda al **checkout de pruebas** (`sandbox_init_point`). Allí se paga
  en una ventana de incógnito, con el **comprador de prueba**, nunca con la cuenta real: si no, Mercado
  Pago dice "Una de las partes con la que intentas hacer el pago es de prueba". Con la llave de una
  cuenta de prueba tipo vendedor (`APP_USR-...`) se usa el checkout normal.
