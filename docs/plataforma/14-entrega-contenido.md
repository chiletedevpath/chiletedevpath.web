# Entrega autenticada de contenido

## Estado y alcance

Estado confirmado en pruebas el 28 de noviembre de 2026: migración aplicada y función desplegada por el propietario. El piloto `programming-variables`, versión 1, carga contenido autenticado y guarda avance declarado mediante el RPC existente. El propietario confirmó su recuperación tras cerrar e iniciar sesión. No ejecuta Java ni califica respuestas. No está publicado en producción.

Los materiales anteriores de páginas estáticas y GitHub siguen siendo públicos. Este piloto no los protege retroactivamente. No cambiar la visibilidad del repositorio de aprendizaje hasta revisar dependencias y migrar sus consumidores.

## Flujo y controles

1. El estudiante solicita la práctica en Mi aprendizaje. No hay descarga automática al iniciar sesión.
2. El navegador envía su bearer a `learning-content`. La función comprueba el token mediante Auth, no mediante claims decodificados sin validación.
3. La consulta a `learning_content` conserva el bearer del estudiante y usa una clave publicable. No usa `service_role`.
4. RLS permite leer filas habilitadas únicamente a cuentas activas con correo confirmado. El rol anónimo carece de permisos. No hay permisos de escritura para estudiantes.
5. La respuesta se entrega con `private, no-store`. El cliente usa `textContent`, no HTML arbitrario; cancela solicitudes y elimina el contenido al cerrar o invalidar la sesión.

El contenido reside en la migración SQL y posteriormente en la base de datos, no en `public/`, el bundle del navegador o el precache PWA. El propietario puede consultar los archivos del repositorio: para mantener confidencialidad frente al público también debe controlar la visibilidad de este repositorio web, que contiene la migración inicial.

El origen permitido es exclusivamente `http://127.0.0.1:4401`. CORS no sustituye autenticación: una llamada directa a PostgREST también queda limitada por RLS. La implementación está fijada al proyecto de pruebas y falla si se configura otro.

## Verificación local

Desde la raíz del repositorio web:

- `npm run platform:unit:test`: contrato HTTP, sesión, origen, denegación y fallos del proveedor.
- `npm run platform:db:test`: PostgreSQL desechable, migración y permisos reales mediante roles simulados; no valida firmas JWT ni servicios remotos.
- `npx playwright test -c playwright.auth.config.js tests/platform/progress.spec.js`: navegador con proveedor simulado, carga bajo demanda, texto seguro, salida y regresiones.
- `npm run build`: compilación pública; el acceso privado continúa fuera de la distribución.

## Registro de habilitación remota

Los pasos siguientes ya se realizaron para el piloto. No repetir migraciones ni despliegues para verificarlo. Las comprobaciones remotas confirmaron denegación sin sesión y con token inválido, denegación por función y RLS de una cuenta ficticia suspendida y recuperación tras reactivarla. El gateway usa la validación Auth propia del handler; la comprobación JWT legacy se desactivó en esta función de pruebas.

Requiere aprobación separada, solo en `chiletedevpath-pruebas`:

1. Revisar y aplicar `202611280001_learning_content.sql`, sin repetir migraciones previas.
2. Configurar `CONTENT_PUBLISHABLE_KEY` en la función con la clave publicable del mismo proyecto. Nunca usar una clave administrativa para este parámetro.
3. Desplegar exclusivamente `learning-content`. Revisar el modo de verificación del gateway para claves publicables y tokens del proyecto; mantener siempre la validación Auth del handler.
4. Probar la entrega con una cuenta de pruebas confirmada, sin sesión y con una cuenta suspendida. Revisar que las respuestas no se cacheen. No anunciar el hito remoto cerrado por las pruebas simuladas.

No cambiar producción, registro, dominio ni visibilidad de GitHub en estos pasos. Si falla el piloto, retirar su entrada de interfaz y deshabilitar sus filas; no eliminar datos de estudiantes. El contrato de progreso se ampliará en una entrega distinta, antes de prometer continuidad de esta práctica.
