# Recuperación de acceso

ID: CDP-PLAT-05 · Revisión documental: 1.0 · Responsable: propietario.
Estado documental: propuesta para revisión. [Control y trazabilidad](README.md).

Fecha: 05/11/2026. Estado: SMTP configurado en pruebas, entrega real confirmada
y recuperación completada por el propietario. Acceso posterior con MFA observado.

## Flujo

«Olvidé mi contraseña» abre `/acceso/recuperacion/solicitar/`. La respuesta visible
es igual si el proveedor acepta o rechaza la solicitud: no confirma que la cuenta
exista ni que se haya entregado un correo. El correo se retira del campo al enviar.

El retorno `/acceso/recuperacion/restablecer/` usa PKCE con el SDK oficial.
El código se retira de la URL antes del intercambio. Un enlace vencido, utilizado,
sin verificador o con errores no abre el formulario. No acepta tokens implícitos
en el fragmento de la URL ni carga perfiles, avance o administración.

Solo los verificadores PKCE se conservan temporalmente en localStorage, bajo
`cdp-recovery:`, sin correo ni ID. Caducan a los cinco minutos; se purgan al leerlos
vencidos, al preparar otra solicitud o al terminar el retorno. Son información
privada: no deben copiarse ni registrarse. El enlace requiere el mismo navegador
y origen local; otro puerto es otro origen.

Tokens y usuario viven en memoria mediante un almacén separado del acceso normal.
Recargar o abandonar el retorno pierde esa sesión y exige otro enlace. Si existe
un TOTP verificado, debe comprobarse antes de habilitar el cambio. El flujo no
desactiva factores ni recupera un autenticador perdido.

La contraseña debe coincidir en ambos campos y tener de 12 a 128 caracteres.
No se recorta; el proveedor sigue aplicando su política. Después del cambio se
solicita cierre global. Si falla, hay un botón para reintentarlo sin cambiar otra
vez la contraseña. Los tokens de acceso emitidos pueden seguir vigentes hasta
caducar: no se promete revocación instantánea. Los campos privados se limpian al
enviar y al salir.

## Límites

La espera de un minuto entre solicitudes es de interfaz, no un límite de seguridad.
La respuesta genérica tampoco impide analizar tiempos o respuestas de la API.
Antes de publicar hay que verificar protección contra abuso y enumeración en el
proveedor, además de límites, entrega de correo y recuperación de MFA.

Las rutas existen solo en desarrollo y quedan fuera de HTML de producción,
sitemap y precarga. El service worker excluye `/acceso/` del caché. No se abrieron
registros ni contrataron planes de pago. SMTP y retorno local están configurados
únicamente en `chiletedevpath-pruebas`.

## Comprobación real realizada

Se seleccionó el plan Free de Brevo. El propietario generó e introdujo la clave
SMTP directamente en Supabase. No se guardó en archivos ni en el chat. Se usa
`smtp-relay.brevo.com:587` con el remitente Gmail verificado de Chilete DevPath.
Brevo reescribió el remitente con su dominio de envío; antes de abrir a estudiantes
hay que autenticar un dominio propio y comprobar entregabilidad.

Se añadió únicamente el retorno
`http://127.0.0.1:4401/acceso/recuperacion/restablecer/`, sin comodines y sin cambiar
Site URL. El primer intento falló con `535 Authentication failed`; no se declaró
entregado. Tras corregir la clave, Supabase registró `/recover` con respuesta 200
y Brevo mostró los eventos Enviado y Entregado del correo de recuperación.

El propietario confirmó que completó el flujo. Después se observó una sesión
autenticada con MFA y autorización de propietario, el nombre visible actualizado
y el avance anterior. El nombre visible no asigna ni modifica privilegios.
No se inspeccionaron contraseña nueva, código MFA, enlace privado ni tokens.

El propietario confirmó manualmente que la contraseña anterior es rechazada,
la nueva permite entrar y volver a abrir el mismo enlace muestra «enlace inválido».
Estas son comprobaciones informadas por el usuario, no ejecuciones automatizadas
observadas. El mensaje comprueba el rechazo de la web; por sí solo no distingue
entre enlace consumido, caducado o verificador local eliminado.

También se observaron en los registros de Supabase `PUT /user` con respuesta 200
y `POST /logout` con respuesta 204 durante la recuperación. Posteriormente, una
prueba independiente con el estudiante ficticio A confirmó que su sesión previa
no puede renovarse tras cierre global; B conservó su renovación. El procedimiento
y sus límites están en [Operación segura](06-operacion-segura.md). No se midió
caducidad JWT. La retirada visual tras comprobación manual de sesión se probó
posteriormente con respuestas simuladas, no con esa pestaña contra el proveedor.
Tampoco se ha probado correo de alta
de estudiantes; el registro sigue cerrado. `example.invalid` solo sirve para
aislamiento, no para comprobar entrega.

## Verificación

`npm run platform:ui:test` reúne 24 pruebas privadas, ocho de recuperación:
almacenamiento temporal sin persistir sesiones, respuesta genérica, espera local,
retorno válido, validación de contraseña, enlace vencido o sin verificador, MFA,
error de cambio, fallo y reintento del cierre global, recarga, teclado y anchos de
320, 390 y 1440 px. La prueba pública verifica que estas rutas no se publiquen.

Son respuestas simuladas: no prueban SMTP, firma JWT, caducidad real del enlace,
revocación real o política remota de contraseñas.

Referencias: [recuperación](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail),
[PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) y
[cierre de sesiones](https://supabase.com/docs/reference/javascript/auth-signout).
