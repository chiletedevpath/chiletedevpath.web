# Operación segura del piloto

| Control documental | Valor |
| --- | --- |
| ID / revisión | CDP-PLAT-06 / 1.3 |
| Fecha | 2026-12-11 |
| Responsable | Propietario de Chilete DevPath |
| Estado | Copia real cifrada e integridad verificadas; restauración real pendiente |
| Alcance | Supabase de pruebas, Brevo y piloto alojado independiente |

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
   el esquema existente se aplicó manualmente y el registro del proveedor no
   sustituye la revisión de los archivos del repositorio.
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

## Restauración local y copia remota

### Copia portable del candidato

En la raíz del repositorio, `./scripts/backup-platform.ps1 -Candidate` fija
el destino remoto a `chiletedevpath-candidato`, usa TLS `verify-full` y solicita
la frase de cifrado dos veces y luego la contraseña PostgreSQL. No usa la
clave de API. La frase debe ser independiente de la contraseña y de alta
entropía. La copia `.cdpbak` se escribe en `.private-backups/`, fuera de Git;
el archivo PostgreSQL no se escribe sin cifrar.

El formato v1 usa AES-256-GCM y PBKDF2-HMAC-SHA256 con 600 000 iteraciones,
una sal de 16 bytes, nonce de 12 bytes y etiqueta de 16 bytes. Contiene los
mismos esquemas y tiene los mismos límites de alcance de la copia local,
pero no depende de DPAPI. `-Candidate -SelfTest` comprueba cifrado, lectura y
rechazo de alteraciones sin conectarse a Supabase.

Para recuperar desde otro equipo Windows, preparar allí el repositorio y un
directorio `.private-backups/` con acceso exclusivo al usuario y SYSTEM.
Trasladar solo el archivo cifrado por un medio propio, por ejemplo una memoria
USB disponible; obtener la frase por separado. `-Candidate -VerifyPath`
comprueba la integridad. `-InspectArchive` prueba que PostgreSQL lee el índice.
El índice real del candidato identifica PostgreSQL 17.12. El ensayo usa la
imagen local `public.ecr.aws/supabase/postgres:17.12.0.006`, con un clúster vacío
en memoria, sin red ni descarga automática. `-RestorePreflight` verifica el
destino con un esquema ficticio y su permiso, sin cargar filas.
`-RestoreTest -SchemaOnly` inspecciona el índice y restaura solo la estructura.
La restauración con `-RestoreTest` se realiza solo en Docker aislado; si faltan
roles o extensiones, no declarar éxito ni cambiar el origen. Para aprobar la
recuperación, comparar datos y permisos, y comprobar Auth por separado.
Ninguno de estos pasos exige contratar almacenamiento. No se da por realizada
la copia remota ni la prueba desde otro equipo hasta registrar su resultado.

El ensayo de Auth se ejecuta con `-Candidate -VerifyPath <archivo.cdpbak>
-RestoreTest -AuthTest`. PostgreSQL y GoTrue comparten únicamente el loopback
del contenedor sin red; no hay puertos publicados, SMTP ni claves del proyecto.
El ensayo cambia la contraseña de la cuenta ficticia B solo en la restauración
temporal, comprueba el inicio de sesión y valida el token con `/user`.
Ambos contenedores se retiran al finalizar. El preflight
`-RestorePreflight -AuthTest` usa datos sintéticos y ya verificó ese flujo.
La ejecución sobre el respaldo real se valida por separado y no acredita
recuperación de SMTP, MFA ni sesiones previas.

El 05/12/2026 pasó `npm run platform:db:test -- --excel` en PostgreSQL desechable,
sin red, puertos ni montajes. Crea datos ficticios, aplica las migraciones e importa
Excel; después vuelca los esquemas `auth`, `public` y `private` y los restaura en
otra base del mismo contenedor. Compara las nueve tablas mediante recuentos y
hashes de sus filas ordenadas, RLS, políticas, privilegios de tablas y columnas,
definiciones de funciones, ejecución para `anon` y `authenticated`, y disparadores.
También pasan las pruebas de aislamiento y escritura concurrente.

Este ensayo no extrae datos de Supabase, no conserva una copia externa, no mide
RPO/RTO y no recupera el servicio Auth real. El contenedor y su volcado temporal
desaparecen al terminar. No sustituye una prueba de restauración remota.

El 06/12/2026 el propietario autorizó custodiar temporalmente una copia cifrada
de cuentas, perfiles y avances del proyecto de pruebas dentro del directorio
local `.private-backups/`. Está excluido de Git; su ACL de Windows no hereda
permisos y solo permite al usuario propietario y SYSTEM. Se verificó un ciclo
de cifrado y descifrado DPAPI `CurrentUser` con datos sintéticos; el archivo de
prueba se retiró. El 11/12/2026 se confirmó una copia real cifrada de 450246 bytes,
creada a las 06:51:17 UTC. Una verificación independiente confirmó el descifrado
y el hash del archivo PostgreSQL de 337316 bytes, con `Synthetic: False`.
La carpeta continúa excluida de Git y no contiene archivos rastreados.
El propietario proporcionó los parámetros de conexión, y el certificado público
`prod-ca-2021.crt` permitió validar el servidor con `sslmode=verify-full`. El intento
sin contraseña alcanzó la solicitud de autenticación, sin ejecutar consultas.
La contraseña se introdujo personalmente en el campo oculto; nunca debe pedirse
por chat ni obtenerse de los secretos del navegador. El propietario confirmó que
el texto visible fuera del campo no era una contraseña real; no se requiere una
rotación por esa captura.

Esta custodia local no protege frente a pérdida del equipo. DPAPI `CurrentUser`
depende del perfil de Windows; no debe suponerse portable a otro equipo. Una
copia externa recuperable requiere una decisión posterior sobre destino y claves.

### Exportación cifrada interactiva

Desde la raíz del repositorio, `pwsh -NoProfile -File scripts/backup-platform.ps1`
solicita la contraseña con entrada oculta. El destino está fijado al proyecto de
pruebas y a `.private-backups/`. Requiere PostgreSQL `pg_dump`, PowerShell 7, el
certificado público y los permisos de carpeta ya configurados. No modifica datos
ni reduce la validación TLS para sortear errores.

El volcado incluye los esquemas `auth`, `public` y `private`, con datos sensibles
de autenticación. No incluye roles globales, objetos de Storage, SMTP ni la
configuración externa de Supabase. El proceso recibe la contraseña temporalmente
en su propio entorno, no en argumentos ni archivos. La salida binaria se recoge
en memoria, se cifra con DPAPI y solo entonces se escribe en un archivo `.dpapi`.
Se limita a 100 MiB de volcado y tres minutos de lectura; un fallo no produce una
copia declarada como válida. No existen archivos SQL o volcados sin cifrar en disco.

Antes de confirmar éxito se descifra el archivo en memoria y se verifica su hash.
`pwsh -NoProfile -File scripts/backup-platform.ps1 -VerifyPath <ruta-absoluta.dpapi>`
repite esta comprobación sin restaurar ni escribir datos en la base. Solo admite
archivos de la carpeta autorizada. El cifrado no es una recuperación completa de
servicios ni demuestra una restauración real.

La opción `-InspectArchive`, junto con `-VerifyPath`, envía el archivo descifrado
en memoria a `pg_restore --list`, sin conexión de base de datos ni archivo temporal
sin cifrar. El 11/12/2026 PostgreSQL pudo leer 370 objetos y 35 entradas de datos
de tablas. Solo se imprimen recuentos, no el índice ni datos personales. Docker
está disponible para preparar un destino aislado; todavía no se ha restaurado
esta copia real ni validado sus dependencias de roles y extensiones.

### Ensayo de la copia real

El 11/12/2026 se ejecutó `-VerifyPath <ruta-absoluta.dpapi> -RestoreTest`.
El destino fue un contenedor PostgreSQL 18 local, sin red, puertos ni montajes del
equipo, con sistema de archivos de solo lectura y datos PostgreSQL en `tmpfs`.
El archivo descifrado se transmitió por entrada estándar sin escribirlo en disco.
`pg_restore --exit-on-error` se detuvo por un rol requerido ausente. No se omiten
propietarios ni privilegios para presentar una restauración parcial como válida.
El contenedor se retiró al terminar; la base original y la copia cifrada no se
modificaron. No se imprimieron instrucciones SQL ni datos del respaldo.

Resultado: restauración real **no completada**. El siguiente ensayo requiere
inventariar los roles y extensiones referenciados y preparar esos prerrequisitos
solo en el destino aislado. Después deben compararse datos, RLS y privilegios;
la recuperación del servicio Auth requiere una validación adicional.

El modo `-SelfTest` pasó con datos sintéticos: escritura cifrada, descifrado,
integridad y rechazo de un archivo alterado; el archivo de prueba se elimina.
Este modo no se conecta a Supabase. La exportación real ya se confirmó; todavía
no se ha restaurado esa copia ni demostrado la recuperación del servicio Auth.

Para la copia real quedan estas decisiones y verificaciones:

1. Acordar pérdida máxima de datos aceptable (RPO) y tiempo máximo de recuperación
   (RTO), responsable, frecuencia y destino de custodia cifrada fuera de Git.
2. Mantener la custodia local autorizada; cualquier traslado de cuentas y avances
   a otro destino requiere autorización. No incluir secretos en comandos,
   historial o logs.
3. Inventariar datos, esquemas, roles y configuración que debe recuperarse. El
   volcado predeterminado de la CLI no incluye datos ni roles personalizados y
   excluye esquemas administrados; no asumir que es una copia completa de cuentas.
4. Restaurar primero en un destino aislado, nunca sobre el proyecto original.
   Comparar datos y permisos y comprobar acceso, aislamiento y avance con cuentas
   ficticias. Medir tiempos reales y registrar las diferencias.
5. Custodiar la copia cifrada, su verificación de integridad y el procedimiento de
   acceso a la clave por separado. Probar que puede recuperarse sin depender
   exclusivamente del equipo original. No crear exportaciones personales en Git.

Debe documentarse qué cubre la copia de base de datos y qué requiere recuperación
separada del proveedor de identidad, SMTP y factores. No asumir que un volcado de
PostgreSQL restaura por sí solo todos los servicios.

Referencias consultadas el 05/12/2026: [copias de Supabase](https://supabase.com/docs/guides/platform/backups),
[plan gratuito](https://supabase.com/kb/faqs/platform/free-plan-backups) y
[referencia de la CLI](https://supabase.com/docs/reference/cli/supabase-config).
El plan gratuito no incluye copias automáticas; no se ha contratado un plan de
pago. Las copias de base de datos tampoco incluyen los objetos de Storage.
Antes de preparar comandos remotos se verificará la versión instalada de la CLI
y el alcance exacto de su exportación.

## Condición de cierre

Un incidente se cierra con causa, cambio autorizado, resultado observado,
limitaciones y riesgo residual. El SMTP puede quedar operativo para pruebas
mientras el registro público sigue bloqueado. Los riesgos R-01 a R-06 del índice
no se consideran resueltos por haber enviado un correo correctamente.
