# E2E de Clicker: modo local

La suite usa la aplicación real, un contexto de navegador limpio por prueba y
persistencia real en `localStorage`. No simula las respuestas de la API.
Esta suite no usa las credenciales del proyecto Supabase. La autenticación
remota y la aplicación efectiva de las políticas RLS se prueban por separado.

## Preparación

```sh
npm ci
npx playwright install chromium
```

Se usa el Chromium de Playwright por defecto. No se necesitan Chrome,
Firefox ni WebKit. También se puede indicar un ejecutable:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="/ruta/a/chromium" npx playwright test
```

## Ejecución

```sh
npx playwright test
npx playwright test --project=chromium
npx playwright test --project=mobile-chromium
npx playwright show-report playwright-report
```

Playwright inicia y detiene su propio servidor con
`npm run dev -- --hostname 127.0.0.1 --port 3001`.
El puerto puede cambiarse con `PLAYWRIGHT_PORT`.
Se da tiempo adicional al arranque y a la primera compilación de Next.
`CLICKER_E2E=1` selecciona `.next-e2e` en la configuración de Next, sin
compartir la salida ni el bloqueo del preview en 3000.

El servidor recibe explícitamente vacías estas variables para que `.env` no
active el proyecto real:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

La suite bloquea y reporta cualquier intento de acceder a endpoints Supabase.
Nunca reutiliza servidores existentes: un puerto ocupado es un error de
arranque, no una razón para conectarse a un preview con credenciales reales.
No lee, modifica ni registra `.env.local`.

## Evidencia y alcance

- Viajes y PWA: CTA de ambos roles, búsqueda vacía y recuperación, publicación
  persistente, solicitud propia rechazada, solicitud pendiente persistente,
  duplicados sin descuento de cupos, cancelación persistente, manifest/iconos,
  cuatro rutas a 375 px, teclado del diálogo y solicitud completa en móvil.
- Acceso local: enlace de la cabecera y del menú móvil por teclado, aviso sobre
  cuentas reales, entrada a la demo como invitado conservando su actividad y
  recuperación manual de un callback sin código.
- Capturas completas de escritorio y móvil: `test-results/`.
- Trazas y capturas de fallos: `test-results/`.
- Informe JSON: `test-results/results.json`.
- Informe HTML: `playwright-report/`.
- Errores JavaScript, `console.error`, HTTP y solicitudes fallidas se adjuntan
  a cada resultado y hacen fallar la prueba. Solo se excluyen los
  `ERR_ABORTED` de navegaciones o prefetches RSC reemplazados por Next.
- Los directorios de resultados están excluidos por el `.gitignore` del proyecto.

Los campos se buscan por sus etiquetas y las acciones por su nombre accesible.
No se comprueban clases CSS, claves privadas del almacén ni detalles internos
de React. Las pruebas deben ejecutarse cuando las rutas y la UI estén listas;
una UI ausente no se registra como una prueba aprobada.

La landing está en `/`; los flujos están en `/viajes`, `/publicar`, `/solicitudes`,
`/acceso` y `/auth/callback`. La compilación de despliegue (`npm run build`) debe ejecutarse
tras la integración de la UI y sin otro proceso de Next utilizando `.next`.

El service worker se bloquea para aislar las solicitudes observadas: la
instalación y el funcionamiento sin conexión de la PWA no están validados.
La intercepción que impide acceder a Supabase también desactiva la caché HTTP
del navegador; esta suite no valida la característica Instant Navigation de
Next ni mide tiempos de carga de producción.

## Supabase y RLS: revisión estática, no prueba remota

Se revisó `supabase/migrations/202612100001_clicker_demo.sql`: activa RLS en
ambas tablas, limita las escrituras a su propietario, conserva solo
`pending/cancelled`, restringe la actualización a `status` y añade controles de
viaje propio, salida futura e identidad inmutable. La restricción única de
viaje/pasajero es la protección de base de datos contra duplicados.

Pendiente después de aplicar migración/seed y habilitar Anonymous Sign-ins:

- Autenticación y persistencia real, sin fallback local.
- Dos sesiones distintas: acceso y cancelación de solicitudes ajenas rechazados;
  lectura del participante autorizado permitida.
- Rechazo de propietario/pasajero falsificado, solicitud propia, estado
  `confirmed` y modificación de identidad.
- Envíos concurrentes duplicados, cancelación y reenvío, sin descuento de cupos.
- Vigencia de los permisos efectivos del proyecto y recuperación tras recargar.

La lectura del SQL y los resultados locales no prueban que esas políticas estén
instaladas ni que se estén ejecutando en el proyecto remoto.
