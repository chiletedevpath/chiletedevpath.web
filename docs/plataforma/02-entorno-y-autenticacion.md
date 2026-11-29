# Entorno y autenticación

ID: CDP-PLAT-02 · Revisión documental: 1.0 · Responsable: propietario.
Estado documental: propuesta para revisión. [Control y trazabilidad](README.md).

Revisión: 05/11/2026. Estado: migración inicial aplicada y comprobada en pruebas remotas.

## Dirección técnica

Supabase es la opción elegida para preparar el piloto local: PostgreSQL,
autenticación gestionada y MFA mediante aplicación autenticadora. El propietario
creó la organización Chilete DevPath y el proyecto `chiletedevpath-pruebas` en Free.
Se verificó el estado Healthy y se deshabilitaron las altas públicas. La confirmación
de correo sigue activa y los accesos anónimos siguen desactivados. Se aplicó la
migración inicial y se asignó la cuenta propietaria con autorización expresa.
El segundo factor TOTP de esa cuenta ya se verificó desde el acceso local.
La web pública y su formulario de contacto no cambian en este hito.

Referencias revisadas:

- [Precios y límites](https://supabase.com/pricing): el plan Free incluye
  500 MB de base de datos y 50 000 usuarios activos mensuales. No equivale
  a capacidad ilimitada ni garantiza disponibilidad continua.
- [Pausa de proyectos gratuitos](https://supabase.com/docs/guides/platform/free-project-pausing):
  los proyectos con poca actividad pueden pausarse tras siete días.
- [MFA TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp): disponible
  sin usar mensajes SMS de pago. La cuenta del proveedor y la cuenta propietaria
  de la aplicación necesitan sus propias protecciones.
- [Correo SMTP](https://supabase.com/docs/guides/auth/auth-smtp): el envío
  predeterminado está limitado a direcciones del equipo y no sirve para abrir
  el registro público. Antes de producción hay que configurar y probar un
  servicio de envío compatible. El EmailJS de contacto no se reutiliza
  automáticamente como SMTP de autenticación.
- [Copias de seguridad](https://supabase.com/docs/guides/platform/backups):
  en Free debemos preparar exportación, custodia y restauración propias.

No se habilitarán SMS, planes de pago o complementos facturables. Los límites
y condiciones deben comprobarse nuevamente al crear el entorno remoto.

## Qué se implementó

`supabase/migrations/202611050001_accounts.sql` prepara una base nueva:

- Perfil personal con nombre editable y titular inmutable.
- Estado de cuenta separado del perfil público.
- Asignación única de propietario en un esquema privado.
- Alta de perfil sin confiar en un rol declarado en los metadatos de registro.
- Políticas por titular, con comprobación de correo verificado y suspensión.
- Listado administrativo limitado a cuentas verificadas, excluyendo al propietario,
  con un máximo de cien filas por llamada en este piloto.
- Acceso administrativo condicionado al propietario y a `aal2`.

No hay todavía inscripciones, informes, paginación del listado, suspensión desde
el panel o eliminación de cuentas. Ya existen interfaz de avance, acceso local a
Supabase, propietario con TOTP y correo de recuperación probado. No aplicar esta migración a un proyecto con usuarios
existentes sin preparar y probar su migración de datos.

La segunda migración ya incorpora el almacenamiento de avance en el proyecto
de pruebas. Su aplicación y límites se documentan en [Avance de Fundamentos](04-avance-fundamentos.md).

## Prueba local reproducible

Desde la raíz de `chiletedevpath-web`, con Node y Docker disponibles:

```powershell
npm run platform:db:test
```

La prueba requiere la imagen local `postgres:17-alpine`; no la descarga.
Crea un contenedor con nombre aleatorio, sin puertos publicados, sin red
externa ni montajes del equipo. Usa cuentas ficticias con dominio `.invalid`.
Al terminar elimina su propio contenedor y su volumen efímero. No conecta con
las bases existentes ni cambia la configuración de Docker.

`supabase/tests/fixture.sql` representa únicamente las funciones y columnas de
autenticación necesarias para probar SQL. No debe ejecutarse en Supabase real:
allí las cuentas, roles y funciones de autenticación ya existen.

La ejecución local pasó los controles de alta sin privilegios, propietario único,
aislamiento, modificación propia, elevación de permisos, correo sin verificar,
suspensión y exigencia de la marca `aal2` para administración.

La prueba asigna claims dentro del proceso SQL para representar sesiones. **No
verifica firmas JWT, un login real ni un desafío TOTP.** El acceso real del
propietario se comprobó por separado desde el navegador. Esta prueba SQL no significa
que las cuentas o permisos ya estén activos en la web publicada.

## Continuidad del piloto

El entorno, propietario y dos estudiantes de prueba ya existen. Las pruebas de
aislamiento por API pasaron y Fundamentos guarda avance desde el acceso local.
No se deben repetir altas ni migraciones para reproducir una comprobación.

La renovación de una sesión previa tras cierre global ya se comprobó con rechazo
remoto; falta caducidad JWT y retirada visual. Recuperación de MFA perdido, ciclo de eliminación, copias/restauración,
protección contra abuso y demás bloqueos se controlan en el [expediente](README.md).
El registro público sigue cerrado. La exclusión privada de PWA ya tiene pruebas
locales; no se presenta como autorización de publicación.

## Aplicación remota comprobada

Con autorización del propietario, se ejecutó `202611050001_accounts.sql` desde
el editor SQL de `chiletedevpath-pruebas`, dentro de la organización Chilete DevPath.
La comprobación previa dio cero usuarios, cero tablas públicas y ninguna tabla
de propietario. No se modificaron RutaGo ni el proyecto pausado.

SHA-256 del archivo ejecutado:
`AA814554D05FB41EFFB9F3BCBE5D7235C7F78FCD237F6817FDEE8823DFEF2BF4`.

Las once comprobaciones posteriores resultaron verdaderas: RLS de las tres tablas,
ausencia de usuarios y propietario, ausencia de lectura anónima y escritura de
propietario por estudiantes, nombre editable, titular inmutable, dos políticas
de titular y trigger de creación instalado.

También pasó una prueba SQL bajo los roles `anon` y `authenticated`, sin crear
usuarios ni asignar identidad: no permite perfiles anónimos ni acceso al listado
administrativo sin propietario. Las transacciones de esa prueba se revirtieron.
Al terminar se confirmó de nuevo que las altas públicas estaban desactivadas,
la confirmación de correo activa y el acceso anónimo desactivado.

La aplicación fue manual, no un `db push` del CLI. No volver a ejecutar esta
migración: antes de adoptar el CLI hay que reconciliar su historial con el esquema
remoto existente. Estas pruebas SQL no cubren login, firmas JWT, TOTP ni aislamiento
por la API real con dos cuentas. El login y TOTP del propietario se verificaron
posteriormente en el acceso local. El aislamiento por API también se comprobó
después y está descrito en [Avance de Fundamentos](04-avance-fundamentos.md).
La configuración posterior de correo está en [Recuperación](05-recuperacion-de-acceso.md).

## Asignación del propietario

El propietario creó su cuenta directamente en el formulario del proyecto de
pruebas e introdujo su contraseña sin compartirla. Se utilizó la confirmación
administrativa del formulario; no hubo una prueba de entrega de correo.

Con autorización posterior expresa, se vinculó esa cuenta al registro único
de propietario. La operación comprobó tanto el identificador como el correo
autorizados, la existencia del perfil, el estado activo y la ausencia de otro
propietario. No se publicó el identificador de la cuenta en este repositorio.

La verificación inicial dio propietario único y cuenta autorizada, entonces con
cero factores MFA verificados. Una prueba SQL con la identidad del propietario y
`aal1` confirmó que la función administrativa deniega acceso. No se simuló
`aal2` para declarar MFA activo. Posteriormente el propietario completó el login
y TOTP reales en la pantalla local. El cliente recibió una sesión `aal2` y la
operación protegida confirmó su autorización. No se inspeccionaron sus secretos.

Las altas públicas permanecen cerradas. No existe todavía un panel administrativo
conectado a la web ni se ha cambiado la web publicada.
