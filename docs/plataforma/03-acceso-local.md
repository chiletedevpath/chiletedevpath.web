# Acceso local y segundo factor

ID: CDP-PLAT-03 · Revisión documental: 1.0 · Responsable: propietario.
Estado documental: propuesta para revisión. [Control y trazabilidad](README.md).

Fecha: 05/11/2026. Estado: flujo probado con respuestas simuladas y acceso real
del propietario confirmado con TOTP y autorización de la base de datos.

## Abrir el piloto

Desde la raíz de `chiletedevpath-web`:

```powershell
npm run dev -- --host 127.0.0.1 --port 4400
```

Acceso: `http://127.0.0.1:4400/acceso/`.

La URL y la clave publicable del proyecto de pruebas se configuran en
`.env.local`, excluido de Git. El ejemplo de variables no contiene claves reales.
No se utiliza una clave de servicio ni una contraseña de base de datos.

La ruta solo existe en desarrollo y el cliente rechaza hosts que no sean locales.
No se incorpora al menú, sitemap, precarga ni HTML de producción. Esto limita el
piloto, pero no sustituye los permisos de la base de datos.

## Flujo

1. El propietario introduce su correo y contraseña directamente.
2. Si ya tiene TOTP verificado, se solicita un código actual.
3. Si no lo tiene, puede configurar una aplicación autenticadora.
4. El QR se genera como PNG en el navegador a partir del URI del proveedor;
   no se envía a un generador externo.
5. El propietario escanea el QR e introduce el código directamente.
6. El SDK comprueba el segundo factor y la base de datos decide el acceso
   administrativo mediante la función protegida. El correo no concede permisos.

Una cuenta con correo confirmado y sin autenticador configurado puede consultar
y guardar su avance personal sin enrolar MFA. La opción de configurarlo sigue
disponible. Si la cuenta ya tiene TOTP verificado, el piloto exige su código antes
de mostrar el avance. Un correo sin confirmar no abre la práctica. Ninguno de
estos flujos concede administración; la base sigue exigiendo propietario y AAL2.

Completar MFA no convierte en propietario a un estudiante. El piloto no muestra
el listado de estudiantes ni es todavía un panel administrativo.

## Sesión y privacidad

«Comprobar sesión» solicita renovación al proveedor. Un rechazo de revocación
reconocido retira perfil, avance, práctica, QR y campos privados, y recarga el
acceso para destruir el cliente en memoria. Un fallo temporal no declara la
sesión revocada ni la comprobación exitosa. No hay sondeo inmediato de otras
pestañas: esta comprobación es manual y los JWT anteriores pueden seguir vigentes
hasta su caducidad. No reemplaza la autorización en servidor.

Se usa el SDK oficial con `persistSession: false` y sin detección de tokens en
la URL. Los tokens permanecen en memoria, no en localStorage o sessionStorage.
Al cerrar sesión se solicita la salida local y se recarga la pantalla; al recargar
o cerrar la página se pierde la sesión del navegador. No se promete revocar todas
las sesiones remotas por cerrar una pestaña.

La contraseña y los códigos se retiran de sus campos después del envío. El QR
se retira tras verificar o cancelar. No hay analítica, registro de credenciales,
capturas automáticas, trazas de autenticación o grabación de vídeo.

El service worker excluye las rutas de acceso, cuenta, administración, autenticación
y API de la caché pública y del fallback offline. Los recursos privados futuros
también requerirán cabeceras adecuadas y autorización en servidor.

La aplicación autenticadora conserva su entrada TOTP. No compartir el QR,
códigos ni capturas. Todavía no hay un procedimiento de recuperación de MFA
integrado en la aplicación: debe resolverse antes de abrir el producto al público.
Si se abandona el enrolamiento antes de verificar, puede quedar un factor pendiente
en el proveedor; no se eliminan automáticamente factores ajenos o verificados.

## Verificación realizada

```powershell
npm run platform:ui:test
npm run ui:test
npm run pwa:test
npm run pwa:check
```

Las cuatro pruebas de autenticación interceptan las llamadas al proveedor y usan
cuentas y códigos ficticios. Comprueban login, QR PNG, código erróneo, MFA,
autorización remota denegada a un estudiante, cierre, recarga, ausencia de
persistencia, teclado y anchos de 320, 390 y 1440 px. No prueban una contraseña,
firma JWT o TOTP reales.

El bloque de acceso, perfil y avance reúne dieciséis pruebas. Incluye estudiante sin MFA,
rechazo de correo sin confirmar, guardado y recuperación, separación simulada de
sesiones, respuestas inválidas, reintento idempotente, conflictos y bloqueo de
guardado cuando falla la lectura. El control de botones del acceso no modifica
los bloqueos del módulo de avance.

## Perfil personal

El bloque «Mi perfil» permite consultar y cambiar únicamente el nombre visible.
El módulo `src/scripts/platform/profile.js` usa `student_profiles`, con filtro por
la identidad verificada y RLS en servidor. No modifica el correo, la autenticación
ni los metadatos de rol. No requiere migraciones ni permisos nuevos.

El nombre admite entre 2 y 60 caracteres Unicode y se muestra como texto, nunca
como HTML. Un error de consulta bloquea la edición; un error de guardado no muestra
éxito. «Actualizar perfil» permite consultar el valor remoto. Al salir o cambiar
de cuenta se retiran nombre, formulario y saludo anteriores. Las respuestas
atrasadas de una sesión cerrada se descartan.

Cuatro pruebas adicionales comprueban validación del nombre, guardado y recuperación,
separación entre sesiones, texto con apariencia de HTML, respuesta con titular ajeno
y pérdida de confirmación. Estos casos usan respuestas simuladas. Posteriormente
el propietario cambió su nombre y se observó el valor recuperado desde su perfil
real; esa observación no sustituye las pruebas de permisos cruzados.

Las 29 pruebas públicas pasaron, incluida la ausencia de `/acceso/` en producción.
Las cinco pruebas PWA pasaron, incluida la exclusión de rutas privadas. La
compilación conserva 36 páginas públicas. El Worker pasó sus doce pruebas y
validación dry-run, sin despliegue.

Se actualizaron dependencias compatibles afectadas por avisos de seguridad,
sin usar `npm audit fix`: Wrangler, Undici y Zod. La instalación final reportó
cero vulnerabilidades. Esto no es una auditoría exhaustiva de la plataforma.

El propietario completó personalmente el login y la configuración del autenticador,
sin compartir contraseña, QR o códigos. Tras su confirmación se leyó únicamente
el resultado del acceso: segundo factor verificado y permiso de propietario
confirmado por la base de datos. El panel del QR ya estaba oculto. La prueba usó
el proyecto remoto de pruebas, no respuestas simuladas.

El propietario confirmó después que pudo cerrar y volver a iniciar sesión con
el autenticador; esta repetición es una comprobación manual informada, no una
prueba automatizada observada. El aislamiento real con dos estudiantes pasó
mediante el script de API descrito en el documento de avance. Quedan pendientes
la recuperación de MFA perdido y medir la caducidad efectiva de JWT. La retirada
visual tras comprobación manual pasó en navegador con respuestas simuladas. El piloto
también comprueba la renovación al recuperar foco, visibilidad o conexión, sin
consultas periódicas y con un intervalo mínimo de un minuto entre intentos
automáticos. No mueve el foco del formulario. Un fallo temporal conserva los datos
y muestra que no se pudo verificar; no equivale a una revocación. Esto no garantiza
detección inmediata entre pestañas ni invalida anticipadamente un JWT. La prueba
independiente de rechazo de renovación pasó y se describe en Operación segura.
La recuperación de contraseña y sus evidencias posteriores están en
[Recuperación de acceso](05-recuperacion-de-acceso.md). La configuración correcta de TOTP no
equivale a que todo el sistema de cuentas esté terminado o publicado.
