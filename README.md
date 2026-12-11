# Clicker

Demo de carpool para **Lourdes ↔ San Salvador**, construida con Next.js, React y TypeScript. El conductor publica asientos de un viaje que ya hará; el pasajero busca ruta y horario y envía una **solicitud pendiente**.

**No hay pagos, reservas confirmadas, verificación de identidad ni garantía de disponibilidad.** Los alias y vehículos de ejemplo son ficticios. Todos los aportes y la comisión ilustrativa de **US$0.25** (`DEMO_COMMISSION`) son de demostración; no se cobra nada. Todas las publicaciones tienen `isDemo: true`.

## Ejecutar

Usa Node.js 22 LTS o posterior y npm:

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>. Para verificar y ejecutar producción:

```bash
npm run lint
npm run build
npm run start
```

## Dos modos explícitos

- **LOCAL:** sin variables reales de Supabase, persiste en `localStorage` de este navegador y origen. No está conectado a una base de datos ni sincroniza dispositivos. Las pestañas del mismo origen comparten la misma identidad; no sirven como conductor y pasajero distintos.
- **SUPABASE:** con configuración real, utiliza exclusivamente Supabase. Un error de autenticación, red, permisos o esquema se muestra como error; **nunca se cambia silenciosamente a local**. La etiqueta del modo identifica el backend elegido, no prueba que la conexión ya haya funcionado.

Los placeholders reconocidos en `.env.example` no son credenciales. Una configuración parcialmente completada o inválida produce un error explícito; no se interpreta como una conexión correcta. Al cambiar de modo, los datos locales **no se suben ni se mezclan** con Supabase.

## Activar tu proyecto Supabase existente

No se necesita crear otro proyecto ni compartir credenciales por chat.

1. Abre tu proyecto en **Supabase Dashboard**.
2. En **Authentication → Sign In / Providers**, activa **Allow anonymous sign-ins / Anonymous Sign-Ins** y guarda. Una sesión anónima de Supabase usa el rol `authenticated`; no equivale al rol público `anon`.
3. En **SQL Editor → New query**, pega y ejecuta **`supabase/migrations/202612100001_clicker_demo.sql`**. Esta migración se ejecuta **una sola vez**; crea tablas, restricciones, índices, triggers, permisos por columna y RLS.
4. En otra consulta ejecuta **`supabase/seed.sql`**. Añade cuatro ejemplos ficticios para mañana/pasado mañana en `America/El_Salvador`.
5. Busca la **Project URL** en **Project Settings → Data API** y una **Publishable key** en **Project Settings → API Keys**. Si tu proyecto utiliza claves heredadas, la alternativa es la clave pública `anon`.
6. Completa **`.env.local`** con esos valores, usando `.env.example` como referencia:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=TU_CLAVE_PUBLICA
   ```

   Para una clave heredada, usa `NEXT_PUBLIC_SUPABASE_ANON_KEY` en lugar de la publishable. Si se definen ambas, tiene prioridad la publishable.

7. Reinicia `npm run dev`. Los valores `NEXT_PUBLIC_*` se incorporan al bundle; un despliegue existente también necesita reconstruirse.

**Nunca pongas una clave `secret`, `service_role`, contraseña o conexión PostgreSQL en `NEXT_PUBLIC_*`.** Estas variables son visibles para cualquier visitante. La seguridad depende de RLS y permisos, no de ocultar la clave pública. El cliente rechaza claves privilegiadas reconocibles.

### Autenticación y privacidad

El cliente se crea de forma diferida en el navegador. Recupera la sesión existente o llama una sola vez a `signInAnonymously()`, compartiendo esa promesa entre solicitudes concurrentes. El identificador permanece asociado a la sesión del navegador. Borrar sus datos puede hacer que pierdas acceso a tus publicaciones/solicitudes; no hay recuperación de cuenta ni identidad verificada.

Usa **alias**, no documentos de identidad, teléfonos, direcciones privadas ni otros datos personales en los campos públicos. Los ejemplos de sistema se pueden leer sin sesión; las sesiones autenticadas pueden leer las publicaciones demo. Las solicitudes solo son visibles para su pasajero y el conductor del viaje.

Esta demo no integra CAPTCHA. Si tu proyecto lo exige, la autenticación muestra ese error hasta que se integre el formulario correspondiente. Antes de una exposición pública amplia, añade protección contra abuso, cuotas y gestión de sesiones; no desactives protecciones de un proyecto de producción para probar la demo.

### Reglas de datos

- Entre 1 y 4 asientos; aporte finito no negativo, máximo dos decimales.
- Salida futura, como máximo a 365 días; las fechas/horas del producto usan **El Salvador (UTC−06:00)**, independientemente de la zona del dispositivo.
- El servidor asigna IDs y `created_at`. Solo el conductor autenticado puede publicar a su nombre; solo los cuatro ejemplos del sistema pueden tener `driver_id = null`.
- No puedes solicitar tu propio viaje ni duplicar una solicitud pendiente.
- Cancelar cambia el estado a `cancelled`. Volver a solicitar reutiliza la misma fila/ID y vuelve a validar el viaje; conserva la fecha original de creación.
- Solicitar **no descuenta asientos**. Puede haber más solicitudes pendientes que asientos: no existe estado `accepted` ni capacidad reservada. Una confirmación futura requerirá transacciones y control atómico de capacidad.
- Solo se concede `UPDATE(status)` sobre solicitudes. No se pueden cambiar propietario, viaje, identificador o timestamp, ni cancelar la solicitud de otra persona.
- No hay edición/borrado de viajes ni aceptación de solicitudes en este contrato.

Los ejemplos locales se crean una sola vez. Los viajes pasados dejan de aparecer en la búsqueda, pero los propios y las solicitudes conservan su historial. En Supabase puedes volver a ejecutar `supabase/seed.sql` para renovar fechas **solo de ejemplos sin solicitudes**; no cambia viajes que ya tengan solicitudes, incluso canceladas. También puedes publicar una salida futura nueva.

## Contrato de integración

`src/lib/types.ts` contiene los tipos compartidos. Desde componentes cliente, llama a estas funciones de `@/lib/rides` en efectos o manejadores y muestra los errores devueltos:

```ts
getTrips(): Promise<Trip[]>
publishTrip(input: TripInput): Promise<Trip>
requestSeat(tripId: string): Promise<RideRequest>
getMyRequests(): Promise<RideRequest[]>
getMyTrips(): Promise<Trip[]>
cancelRequest(requestId: string): Promise<void>
getConnectionMode(): ConnectionMode // "supabase" | "local"; seguro en SSR
getCurrentSessionId(): Promise<string>
```

`getMyRequests()` incluye el viaje relacionado en `request.trip`. `getTrips()` devuelve salidas futuras ordenadas por fecha/hora; ruta y horario se filtran en la interfaz. `DEMO_COMMISSION` se exporta desde `@/lib/rides` y `@/lib/constants`.

No llames a las operaciones de almacenamiento durante renderizado del servidor. `getConnectionMode()` sí es seguro durante SSR y no crea clientes ni sesiones.

## Pruebas

Las pruebas de datos usan el ejecutor incluido en Node y el TypeScript ya instalado; no requieren paquetes ni credenciales adicionales:

```bash
npm run test:data
```

Compilan la capa de datos en una carpeta temporal y la eliminan al terminar. Cubren validación, zona horaria, configuración/clave privilegiada, persistencia, duplicados, cancelación/reenvío, propiedad y almacenamiento corrupto/bloqueado.

Las pruebas de navegador usan Playwright:

```bash
npx playwright install chromium
npm test
```

Playwright inicia un servidor aislado en el puerto 3001 y compila en `.next-e2e`. Las pruebas locales no utilizan las credenciales de `.env.local`; conservan separado el servidor de desarrollo del puerto 3000. Los reportes y capturas se guardan en carpetas excluidas de Git.

### Prueba manual local

1. Ejecuta sin variables reales de Supabase y comprueba la etiqueta **LOCAL**.
2. Busca Lourdes → San Salvador para mañana y solicita uno de los ejemplos.
3. Confirma el estado pendiente, recarga y comprueba que sigue presente.
4. Intenta duplicarla: debe aparecer un error y conservarse una sola solicitud.
5. Cancela y vuelve a solicitar: debe reutilizar el mismo ID y no reducir asientos.
6. Publica un viaje futuro y comprueba Mis viajes. No debe permitir solicitar tu propio viaje.

### Prueba conectada y RLS

Después de ejecutar ambos SQL y configurar las variables, usa **dos perfiles de navegador independientes**:

1. El perfil A publica una salida; el perfil B la encuentra y solicita.
2. A puede leer solicitudes de su viaje mediante la API, pero no modificarlas. El contrato de UI actual no incluye un listado de solicitudes recibidas.
3. B ve y cancela su solicitud. Un tercer perfil no debe poder leerla ni modificarla.
4. Las llamadas directas a la API deben rechazar: insertar para otro usuario, solicitar un viaje propio, duplicados, `is_demo = false`, cambiar `passenger_id`/`trip_id`/`created_at`, y estados distintos de `pending`/`cancelled`.
5. Verifica que un fallo de configuración o de esquema muestra un error, sin datos locales sustituyendo a Supabase.

Las pruebas automáticas locales **no prueban una conexión real ni la ejecución de RLS en tu proyecto**. Los SQL deben ejecutarse y verificarse en el Dashboard del proyecto autorizado.

### Recuperar almacenamiento local

Claves: `clicker:v1:data` y `clicker:v1:session`. Si el JSON está corrupto o el navegador bloquea/quota el almacenamiento, la app muestra un error: no borra ni sustituye silenciosamente tus datos.

Para restablecer **solo esta demo local**, copia primero el contenido de ambas claves desde las herramientas del navegador → Application → Local Storage. Después elimina únicamente esas dos claves y recarga. Se perderán los viajes/solicitudes locales y se generarán nuevos ejemplos y una identidad local; no afecta Supabase. No uses `localStorage.clear()` en un origen compartido.

## Vercel y GitHub

1. Sube el repositorio a tu GitHub e impórtalo en tu proyecto Vercel existente, framework **Next.js**.
2. Define la URL y la clave pública en **Vercel → Project Settings → Environment Variables** para los entornos que uses (Production/Preview/Development).
3. Despliega o vuelve a desplegar después de modificar variables. Sin variables, ese despliegue funciona explícitamente en modo LOCAL.
4. Comprueba la etiqueta del modo, las solicitudes y los errores en el despliegue. Los perfiles/dispositivos solo comparten publicaciones en modo Supabase.

Vercel detecta Next.js automáticamente: usa `npm run build` y el directorio de salida predeterminado. La PWA requiere HTTPS, que Vercel proporciona. Para un dominio propio, puedes definir `NEXT_PUBLIC_SITE_URL` con su URL absoluta; de lo contrario, los metadatos usan la URL que Vercel proporciona al despliegue.

No subas `.env.local`, claves privadas ni tokens de Supabase/GitHub/Vercel. `.gitignore` excluye los archivos `.env*` y conserva una excepción específica para **`.env.example`**, que solo contiene instrucciones y valores vacíos.

## Límites de la demo

No hay pagos, chat, seguimiento GPS, comprobación de licencia/vehículo/identidad, verificación de conductores, confirmación de asientos, notificaciones ni recuperación de cuentas. La persistencia local está pensada para una sesión de demostración; no implementa transacciones entre pestañas. No se debe usar para coordinar viajes reales sin desarrollar esos flujos y revisar operación, privacidad y seguridad.
