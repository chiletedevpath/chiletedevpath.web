# Operación segura del piloto

| Control documental | Valor |
| --- | --- |
| ID / revisión | CDP-PLAT-06 / 1.0 |
| Fecha | 2026-11-05 |
| Responsable | Propietario de Chilete DevPath |
| Estado | Procedimiento propuesto; aprobación pendiente |
| Alcance | Supabase de pruebas, Brevo Free y aplicación local |

El [expediente de plataforma](README.md) define referencias, evidencia y riesgos.
Este procedimiento no autoriza cambios en producción ni acceso de otros usuarios.

## Prerrequisitos

- Confirmar nombre y referencia del proyecto antes de cualquier cambio remoto.
- Mantener registro público cerrado; no desactivar confirmación de correo o MFA.
- Usar cuentas ficticias de aislamiento, nunca reutilizar datos de otras aplicaciones.
- Verificar que no se activen facturación, complementos o planes de pago.
- El propietario introduce secretos y contraseñas directamente en la interfaz autorizada.

## Cambios de esquema y aplicación

1. Revisar el árbol de trabajo y preservar cambios ajenos. Identificar archivos y
   contrato afectados antes de editar.
2. Probar migraciones en PostgreSQL efímero con `npm run platform:db:test`.
   No ejecutar `db push` sobre el proyecto existente sin reconciliar el historial:
   las dos migraciones actuales se aplicaron manualmente.
3. Preparar recuperación de datos y procedimiento inverso antes de cambiar un
   esquema con datos. Un `ROLLBACK` de una transacción de prueba no es un plan de
   restauración de una migración ya confirmada.
4. Ejecutar validaciones pertinentes: `platform:ui:test`, `ui:test`, `pwa:test`,
   `build`, `format:check`, `data:typecheck` y `modules:check`.
5. Registrar revisión probada, entorno, comando, resultado esperado, resultado
   observado, limitaciones y responsable. No incluir IDs reales o respuestas privadas.
6. Solicitar aprobación antes de commit y publicación según el alcance acordado.
   No mezclar cambios de datos, permisos y diseño sin una justificación revisable.

Los comandos se ejecutan desde la raíz de `chiletedevpath-web`. La prueba remota
`npm run platform:api:test -- --run` inicia sesiones y guarda avances ficticios:
requiere las dos cuentas acordadas, configuración local ignorada y autorización
para ese entorno. No es una comprobación de solo lectura.

## Incidente de correo

1. Registrar hora con zona horaria, entorno y síntoma sin reenviar solicitudes
   repetidamente. La respuesta genérica del formulario no confirma entrega.
2. Revisar `/recover` en los logs Auth de Supabase. Distinguir aceptación de API,
   autenticación SMTP, recepción por Brevo y entrega al servidor destinatario.
3. Ante `535 Authentication failed`, comprobar usuario SMTP y existencia/estado
   de una clave SMTP. No usar contraseña Gmail ni clave API. El propietario
   reemplaza la clave en el proveedor y Supabase; nunca se copia al repositorio.
4. No desactivar restricciones de IP o protecciones para probar sin diagnóstico
   y autorización. Un remitente verificado no garantiza entregabilidad.
5. Tras corregir, realizar una sola solicitud y contrastar Supabase y Brevo.
   Entregado no prueba que el usuario lo haya leído o que esté fuera de spam.
6. El propietario abre el enlace e introduce TOTP y contraseña nueva. No capturar
   pantalla ni consultar contenido de campos o enlaces privados durante ese paso.

El error 535 y su corrección del 2026-11-05 se describen en
[Recuperación de acceso](05-recuperacion-de-acceso.md).

## Prueba de revocación

Preparar una sesión de cuenta de prueba antes del cierre global y mantener su
cliente abierto en memoria. No exportar tokens a archivos, al chat o a URLs.
Tras ejecutar el cierre, intentar renovar esa misma sesión mediante el SDK y
confirmar el rechazo del proveedor; comprobar también que la interfaz retire los
datos privados al recibir el fallo. Un login nuevo no sustituye esta prueba.

Registrar por separado: resultado de renovación, acceso con JWT anterior hasta
su caducidad y acceso administrativo. No prometer revocación inmediata de JWT.
La renovación se comprobó el 2026-11-05 con
`npm run platform:sessions:test -- --run` en el proyecto de pruebas. El script
abrió dos sesiones de A y una de B, cerró globalmente A y recibió HTTP 400 con
`refresh_token_not_found` al renovar la sesión anterior. B pudo renovar y A pudo
iniciar sesión de nuevo. Se comprobó limpieza mediante cierre local explícito.

El primer ensayo detectó una expectativa incorrecta del script: el SDK conserva
la sesión en memoria si su JWT aún está vigente, aunque rechace la renovación.
Se separaron ambas condiciones, sin modificar el SDK. Cuatro pruebas locales
comprueban el procedimiento y evitan confundir fallos de red o servicio con una
revocación correcta. La cuenta propietaria no fue utilizada ni modificada.

La retirada visual al pulsar «Comprobar sesión» pasó en navegador con respuestas
simuladas: un rechazo reconocido elimina datos visibles y recarga el acceso;
un fallo temporal no se interpreta como revocación. No se presenta como una prueba
de esa misma pestaña contra Supabase real. Falta medir caducidad efectiva del JWT
y acordar la detección entre pestañas; no hay cierre visual remoto instantáneo.
El script no se presenta como prueba del cambio de contraseña: verifica cierre
global de una cuenta ficticia. No repetir cambios de contraseña para generar logs.

## Secretos y evidencias

No versionar `.env.local`, `.env.platform-test.local`, claves SMTP, contraseñas,
QR, códigos MFA, JWT ni enlaces de recuperación. Ignorar un archivo no prueba que
nunca se haya publicado: revisar también archivos rastreados e historial antes
de liberar. Ante exposición, revocar o rotar primero; borrar un archivo no revoca
una credencial ni elimina su historial.

La evidencia técnica publicable contiene IDs de prueba, resultado resumido y
referencia al caso. Las capturas temporales son auxiliares, se revisan antes de
compartir y no se conservan como archivo permanente sin finalidad definida.
Los plazos de logs y evidencias privadas aún deben fijarse antes de publicación;
no se declara una política de conservación que todavía no existe.

## Copia y restauración pendientes

No existe en este expediente un ensayo de restauración aprobado. Antes de abrir
cuentas, acordar RPO y RTO, exportar esquema y datos necesarios, custodiar la copia
con cifrado y acceso restringido, y restaurarla en un entorno aislado. Comprobar
integridad, permisos, aislamiento y recuperación de autenticación sin sobrescribir
el proyecto original. No almacenar exportaciones con datos personales en Git.

Debe documentarse qué cubre la copia de base de datos y qué requiere recuperación
separada del proveedor de identidad, SMTP y factores. No asumir que un volcado de
PostgreSQL restaura por sí solo todos los servicios.

## Condición de cierre

Un incidente se cierra con causa, cambio autorizado, resultado observado,
limitaciones y riesgo residual. El SMTP puede quedar operativo para pruebas
mientras el registro público sigue bloqueado. Los riesgos R-01 a R-06 del índice
no se consideran resueltos por haber enviado un correo correctamente.
