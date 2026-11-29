# Avance de Fundamentos

ID: CDP-PLAT-04 · Revisión documental: 1.0 · Responsable: propietario.
Estado documental: propuesta para revisión. [Control y trazabilidad](README.md).

Fecha: 05/11/2026. Estado: migración probada localmente, aplicada y verificada en
`chiletedevpath-pruebas`. El acceso local permite consultar y guardar el avance.
El propietario comprobó el guardado y la recuperación después de volver a iniciar
sesión con segundo factor. El aislamiento por API con dos estudiantes reales
también pasó en el proyecto de pruebas.

## Qué se guarda

El primer piloto registra una sola actividad, con ID estable
`fundamentals-input-process-output` y versión 1. El catálogo contiene su ruta,
títulos ES/EN y los puntos `identify`, `check`, `compare` y `explain`.

Cada cuenta tiene como máximo un registro por actividad y versión:

- Estado: `in_progress` o `completed`.
- Último punto del recorrido registrado.
- Revisión para detectar escrituras antiguas.
- Fechas de inicio, actualización y finalización, asignadas por la base de datos.
- Identificador y contenido mínimo de la última solicitud para reconocer reintentos.

No se guardan las notas del ejemplo, contraseñas, predicciones, códigos MFA ni
reflexiones. Tampoco se guarda el punto exacto de una animación. Esta primera
versión registra hitos; no promete restaurar cada entrada de la simulación.

## Qué significa terminar

`completed` es un recorrido declarado por el estudiante, no una evaluación.
El registro lleva `reporting = self_reported`. La base rechaza estados como
`verified` o `approved`: todavía no existe una comprobación de dominio.

La base valida que el punto de finalización sea `explain`, pero no puede probar
que una persona haya comprendido o leído la página a partir de una solicitud
del navegador. Las métricas deberán conservar esa distinción.

## Permisos y consistencia

La tabla `student_progress` admite lectura únicamente del titular activo con
correo confirmado. No se conceden escrituras directas a estudiantes. El
propietario tampoco recibe lectura global de esta tabla.

La función `save_activity_progress` toma el titular de la sesión. No acepta un
ID de usuario, fechas ni una calificación enviados por el cliente. Valida la
actividad y versión, el punto, el estado y la revisión esperada.

La revisión comienza en uno. Un guardado nuevo exige conocer la revisión actual.
Un conflicto devuelve `40001`: el cliente deberá recargar el dato antes de decidir
qué enviar; nunca reintentar automáticamente sobrescribiendo la revisión nueva.

Reenviar la última solicitud con el mismo ID y los mismos datos devuelve el
registro sin incrementar la revisión. Cambiar el contenido usando ese ID se
rechaza. Si ya hubo otro guardado, un reintento antiguo produce conflicto; no se
mantiene un historial ilimitado de solicitudes. La finalización y el punto de
avance no retroceden por una sincronización posterior.

Las escrituras de una misma cuenta se serializan mediante el bloqueo de su fila
de estado. El bloqueo también permite comprobar la suspensión antes de escribir.
Eliminar una cuenta elimina sus registros de avance mediante la relación de
titularidad; no afecta al avance de otros estudiantes.

## Pruebas ejecutadas

Desde la raíz de `chiletedevpath-web`:

```powershell
npm run platform:db:test
```

El script aplica ambas migraciones en un contenedor efímero sin puertos ni datos
reales y ejecuta las pruebas de cuentas y avance. Luego ejecuta dos guardados
simultáneos con la misma revisión esperada: solo uno se acepta y el otro debe
devolver conflicto. El contenedor y su volumen se eliminan al terminar.

Se verificaron:

- Lectura del catálogo público y rechazo del avance anónimo.
- Guardado propio, reintento idempotente y rechazo de IDs reutilizados con otro contenido.
- Rechazo de versiones, puntos y estados no admitidos.
- Ausencia de inserción, edición o borrado directo desde el rol de estudiante.
- Aislamiento entre dos estudiantes, incluso usando el mismo ID de solicitud.
- Ausencia de acceso administrativo de un estudiante.
- Ausencia de lectura global del avance por el propietario.
- Conservación del avance terminado frente a regresiones.
- Rechazo de cuentas suspendidas y eliminación por titular.
- Protección frente a dos escrituras simultáneas.

Estas pruebas usan identidades representadas en SQL, no dos logins reales en
Supabase. La prueba separada de API real se describe más abajo. No se declaran
sincronización offline o métricas de producción.

## Interfaz local

En `/acceso/`, después de validar el acceso personal y, si corresponde, el segundo
factor, «Practicar Fundamentos» abre el recorrido
aprobado dentro de la misma página. «Guardar mi avance» envía únicamente el punto,
estado, versión, revisión esperada e identificador de solicitud. La confirmación
se muestra solo después de validar la respuesta del servidor.

Al volver a iniciar sesión se consulta el registro guardado; no se restauran las
entradas ni la reflexión. Si hay un conflicto hay que pulsar «Actualizar avance»
antes de guardar. Un fallo de consulta nunca se interpreta como un avance vacío.
La sesión vive en memoria y termina al recargar: por eso la práctica está integrada
en el acceso, sin navegar a una página diferente.

`npm run platform:ui:test` comprueba 24 casos con respuestas simuladas: acceso,
MFA, permisos, validación de respuestas, recuperación y separación entre dos
sesiones, reintento tras perder la confirmación y conflicto de revisión. También
comprueba que la reflexión no se envíe y que no haya desbordamiento a 320 px.
Incluye acceso personal sin MFA obligatorio, rechazo del correo sin confirmar y
guardado bloqueado tras un fallo de consulta. Las cuentas con MFA ya configurado
siguen verificándolo al entrar. Estas pruebas no sustituyen las comprobaciones
con Supabase real.

El 05/11/2026 se observó «Guardado confirmado» con la cuenta del propietario.
Después de que el usuario cerrara sesión y volviera a entrar con segundo factor,
la interfaz mostró el mismo registro «En curso · Identifica» y su fecha original.
Esto verifica guardado y recuperación de ese punto con el SDK real; no prueba
todavía finalización real, aislamiento entre estudiantes ni recuperación offline.
No se capturaron contraseñas, códigos ni tokens.

Si el puerto habitual está ocupado, en PowerShell se puede usar el servidor local
disponible: `$env:PLATFORM_TEST_PORT='4401'; npm run platform:ui:test`.

El registro público permanece cerrado. El piloto no debe habilitarse para otros
usuarios hasta resolver recuperación de MFA, eliminación, límites de solicitudes
y los demás bloqueos del [expediente](README.md).

## Prueba de aislamiento por API

El script `scripts/test-platform-api.mjs` acepta únicamente el proyecto de pruebas,
una clave publicable y las identidades `student-a@example.invalid` y
`student-b@example.invalid`. No crea cuentas, no abre el registro ni utiliza una
clave administrativa. Inicia dos sesiones reales y comprueba perfiles propios,
rechazo administrativo, guardado idempotente y rechazo de lectura, modificación,
inserción o suplantación del avance ajeno en ambos sentidos.

Antes de ejecutarlo, el propietario debe crear esas dos cuentas en Authentication
del proyecto de pruebas, con correo confirmado y contraseñas distintas. Las
contraseñas se introducen únicamente en `.env.platform-test.local`, ignorado por
Git. No compartirlas por chat. La prueba no usa ni modifica la cuenta propietaria.

Desde la raíz del repositorio:

```powershell
# Comprueba las restricciones del script sin acceder a Supabase.
node --test scripts/tests/platform-api-config.mjs
# Valida la configuración sin iniciar sesiones ni escribir datos.
npm run platform:api:test
# Inicia sesiones y guarda un registro ficticio por estudiante.
npm run platform:api:test -- --run
```

La salida no contiene IDs, contraseñas, tokens ni respuestas privadas. Los avances
ficticios quedan en el proyecto de pruebas, identificados por esas dos cuentas;
no se borran automáticamente.

Ejecutada el 05/11/2026 contra `chiletedevpath-pruebas`, con salida 0. Pasaron:

- Dos sesiones reales con correos confirmados y perfiles limitados al titular.
- Rechazo del directorio administrativo para ambas cuentas.
- Guardado propio y reintento sin duplicar revisión.
- Lectura del avance ajeno sin filas visibles en ambos sentidos.
- Modificación e inserción directas rechazadas por permisos.
- Suplantación mediante un parámetro de titular no admitido rechazada.
- Registros propios intactos después de las solicitudes cruzadas.

No se utilizó una clave administrativa ni se modificó la cuenta propietaria.
Esto comprueba el aislamiento probado, no la finalización real de una actividad,
el guardado de nombre desde la interfaz, recuperación de credenciales o borrado
de cuentas. Las sesiones de prueba se cerraron al terminar.

## Aplicación remota comprobada

El propietario autorizó aplicar únicamente `202611050002_progress.sql`. Antes
de ejecutarla se comprobó que las tablas nuevas no existían y que había una sola
cuenta y un solo propietario. El contenido del editor se comparó con el archivo
probado y coincidió exactamente, normalizando los saltos de línea.

SHA-256 del archivo aplicado:
`EDAC3C259D24594F1B91556B533C3C7C7B3997D8FCEDEDFFBF5C13308C82879D`.

Se verificaron RLS en ambas tablas, ausencia de escrituras directas para estudiantes,
ausencia de lectura anónima del avance y conservación del propietario único.
La consulta del catálogo y el rechazo de guardado se probaron bajo el rol `anon`.

En una transacción separada, bajo `authenticated` y con la identidad del propietario
representada mediante claims SQL, se probó crear avance, reenviar la solicitud sin
incrementar revisión y marcar el recorrido terminado como `self_reported`. La
transacción se revirtió. El resultado final fue `PASS`, una actividad, cero avances
de prueba restantes y un propietario.

No se crearon estudiantes reales ni credenciales, no se abrió el registro público
y no se modificaron RutaGo ni producción. La ejecución fue por editor SQL, no por
CLI: no repetir ninguna migración; primero reconciliar el historial si se adopta
el CLI. Las comprobaciones anteriores no sustituyen una prueba desde el SDK con
dos sesiones reales.
