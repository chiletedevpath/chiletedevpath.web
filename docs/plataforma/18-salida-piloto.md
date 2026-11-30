# Salida del piloto alojado

## Estado del 30 de noviembre de 2026

Actualización del diseño aprobada y desplegada. Código de referencia:
`8775c2f9f5e1d61e5e17631826851fc7cd28f59c` en `entrega/piloto-acceso`.
Versión de Cloudflare: `65d04d25-be20-4408-8997-d206d36e4f45`.
El SHA remoto de `main` se mantuvo en `f30fbd40ee46e59932f816d66a70e240553c3eed`;
no se integró la rama de entrega ni se ejecutó su publicación por GitHub Pages.

Después de actualizar, el acceso respondió HTTPS 200 con las cabeceras privadas
previstas y las vistas internas siguieron en 404. Chromium comprobó el acceso en
1440, 390 y 320 píxeles: título corregido, navegación de Materiales presente en
el documento, sin errores JavaScript ni desbordamiento horizontal. Esta comprobación
no inició sesión; la aceptación funcional anterior y las pruebas locales simuladas
del nuevo panel siguen registradas por separado. La web principal respondió 200.

Aceptación del panel actualizado: el propietario confirmó «sí, todo conforme»
tras revisar Aprendizaje, Materiales, Mi perfil y Seguridad, incluidos continuación
del avance, apertura y descarga de archivos y retirada de materiales privados al
cerrar sesión. Es una comprobación declarada por el propietario sobre el piloto
alojado, no una prueba ejecutada por el agente. No se solicitó ni ejecutó borrado.
Esta conformidad cierra la revisión del nuevo panel; no autoriza integrar en
`main`, abrir el registro ni trasladar las cuentas a producción general.

Piloto desplegado en `https://piloto.chiletedevpath.com/acceso/` mediante el Worker
independiente `chiletedevpath-piloto`. La web principal responde HTTP 200 y no se
ha modificado su despliegue. El piloto sigue usando Supabase de pruebas y la
lista privada de registro; no se anuncia como producción general.

Verificación remota sin credenciales:

- Las cuatro páginas reales de acceso y correo responden HTTPS 200.
- Las páginas de acceso incluyen `Cache-Control: private, no-store, max-age=0`
  y `X-Robots-Tag: noindex, nofollow, noarchive`.
- Las vistas internas de diseño y propietario responden 404.
- Los preflight de `learning-content` y `delete-account` responden 204 con el
  origen HTTPS exacto del piloto. Sin sesión ambas funciones responden 401.
  En eliminación, el rechazo proviene del gateway; no prueba el handler autenticado.
- Chromium cargó el login en 1440 x 1000 y 390 x 844 sin errores JavaScript ni
  desbordamiento horizontal. No se enviaron credenciales ni formularios.

Aceptación del propietario: el 30 de noviembre confirmó acceso correcto y mostró
la sesión alojada con materiales y avance recuperados. Después confirmó «todo ok»
para la comprobación solicitada de cierre y nuevo inicio de sesión, continuidad
del avance y recuperación de contraseña desde el nuevo dominio. Estas últimas
pruebas se registran como declaración del propietario, no como ejecución observada
por el agente ni como revisión independiente.

Entrega del piloto restringido aceptada dentro de este alcance. No se ha validado
eliminación real ni recuperación de MFA en esta publicación. No se autoriza por
esta aceptación el registro abierto, la migración a producción general ni cambiar
la visibilidad de los materiales en GitHub. La sincronización del código se
mantiene en una rama de entrega, separada de `main` y su despliegue de producción.

Las secciones siguientes conservan la preparación y sus criterios; los requisitos
de DNS/TLS, hosting y CORS indicados como pendientes durante la preparación ya
cuentan con la evidencia remota anterior.

## Alcance congelado

### Reorganización visual local posterior a la aceptación

El propietario solicitó corregir la distribución antes de sincronizar el código.
La nueva interfaz separa Aprendizaje, Materiales, Mi perfil y Seguridad. El resumen
agrupa las continuaciones; el visor muestra un tema cada vez, con selector nativo
en móvil. MFA y permisos quedan en Seguridad. La eliminación está cerrada por
defecto y su confirmación conserva el flujo existente, con acción destructiva
diferenciada. No cambian contratos, políticas RLS, registro ni datos remotos.

El propietario revisó la iteración local y confirmó la mejora del diseño. También
se simplificó la redacción del acceso y del panel, manteniendo los avisos de
seguridad y las restricciones del piloto.

### Sincronización sin despliegue de producción

La revisión encontró 27 commits locales respecto de `origin/main`, sin commits
remotos adicionales, y cambios en 194 archivos. El lote incluye páginas públicas,
no solo la plataforma. El workflow de GitHub Pages se ejecuta con cada push a
`main`; por tanto, sincronizar directamente allí también publicaría esos cambios.

La rama de entrega es `entrega/piloto-acceso`. Su push no coincide con el disparador
del workflow actual. La integración a `main` y la publicación de la web principal
requieren una revisión separada. La actualización del piloto se realiza con
`npm run build:pilot` y `npm run pilot:deploy`, exclusivamente sobre el Worker y
subdominio del piloto. No se abre el registro ni se migran datos a producción.

La revisión básica de archivos versionados encontró solo `.env.example`, no los
archivos de entorno locales, paquetes privados, compilados ni capturas de pruebas.
Esto no sustituye una auditoría completa de secretos o del historial.

Validación local: 30 pruebas de navegador de acceso, MFA, perfil, progreso,
materiales y eliminación simulada; 31 unitarias; tipos, datos y build del piloto.
La navegación y el cambio de sesión se repitieron tras ajustar el reinicio visual.
Las capturas usan exclusivamente identidades ficticias y servicios simulados,
con temas claro/oscuro y tamaños de escritorio/móvil. No prueban por sí mismas
el flujo remoto de cuentas.

La siguiente entrega prioriza publicar un piloto para invitados, no importar todo el currículo. Incluye acceso, recuperación, perfil, avance existente y dos temas de Programación básica. No incluye registro abierto, evaluación automática, aplicación móvil ni protección integral del repositorio de aprendizaje. La web pública existente no debe interrumpirse.

## Bloqueos de publicación

### Preparación local del 30 de noviembre de 2026

Destino aprobado: `https://piloto.chiletedevpath.com`, separado de la web pública.
`npm run build:pilot` genera `dist-pilot/` y comprueba las cuatro páginas reales,
la exclusión de maquetas y la ausencia de acceso en el sitemap. Requiere la URL
y clave publicable del proyecto de pruebas en la configuración local existente.
El build normal sigue excluyendo todas las páginas de cuenta. No se modifica el
workflow público de GitHub Pages ni se publica el artefacto automáticamente.

El piloto queda vinculado explícitamente al proyecto de pruebas existente; no es
un entorno de producción ni contiene una nueva base aislada. La autorización del
subdominio no abre el registro: permanece la lista privada de correos en Supabase.
La comprobación del origen en el cliente evita errores de configuración, pero no
es una barrera de autorización: esta depende de Auth y RLS.

Pendiente antes de subirlo: elegir alojamiento gratuito y configurar DNS/TLS;
autorizar el origen HTTPS exacto en las funciones remotas; añadir los retornos
exactos `/acceso/confirmacion/` y `/acceso/recuperacion/restablecer/` en Supabase;
configurar cabeceras HTTP `Cache-Control: no-store` en `/acceso/*` y verificar
los flujos alojados. Una etiqueta meta no sustituye esa cabecera. El servicio de
contacto y la función de eliminación también conservan sus restricciones actuales;
no se deben anunciar como operativos en el piloto sin validarlos.

Reversión inicial: retirar el despliegue del subdominio y sus retornos/orígenes
autorizados. No requiere borrar estudiantes ni modificar la web pública.

Evidencia local: build público de 36 páginas, piloto de 40 páginas, 28 pruebas
unitarias, cinco pruebas de caché PWA, tipos y formato correctos. Estos resultados
no prueban DNS, TLS, entrega de correo ni autorización desde el dominio alojado.
La prueba de exclusión del acceso en el build público también pasó en Chromium:
las rutas reales e internas devuelven 404 y no aparecen en sitemap ni precaché.

### Alojamiento independiente

`pilot/wrangler.jsonc` define un Worker de archivos estáticos distinto del Worker
de contacto. Solo enlaza `piloto.chiletedevpath.com`; no tiene rutas sobre el
dominio principal ni URLs alternativas workers.dev. El comando `npm run build:pilot`
incorpora `pilot/_headers` y un robots.txt que excluye todo el piloto. Estas reglas
solo pertenecen a `dist-pilot/`, nunca al artefacto público `dist/`.

Comprobación local: `npm run build:pilot` y después `npm run pilot:check`.
Publicación, solo tras cerrar los requisitos remotos: `npm run pilot:deploy`.
Wrangler necesita una sesión autorizada y la zona DNS del dominio en esa cuenta.
No usar una cuenta temporal de vista previa para este despliegue.

Estado del 30 de noviembre: build de 40 páginas, 30 pruebas unitarias, formato y
`pilot:check` correctos. El dry-run reconoce 150 archivos y no publica recursos.
La autorización de Wrangler se completó mediante el flujo de dispositivo y
`wrangler whoami` confirmó la cuenta del propietario. El propietario confirmó
haber guardado los dos retornos HTTPS exactos de correo en Supabase; esa
configuración todavía no se ha consultado ni probado desde aquí.

Los entrypoints locales de `learning-content` y `delete-account` admiten el origen
HTTPS exacto del piloto además de `http://127.0.0.1:4401`. No aceptan comodines ni
el dominio público principal. La autenticación y los permisos de cada handler
permanecen intactos. Falta aplicar este cambio en ambas funciones remotas antes de
publicar el frontend. En el editor del dashboard solo se modifica `origins` en
`index.ts`; se conservan los imports y el handler remoto, incluido su nombre de
archivo. No se cambia la opción JWT del gateway como parte de esta operación.

La restricción a invitados depende de la lista de registro, Auth y RLS, no de
robots.txt ni de ocultar el subdominio. Los formularios HTML son públicos; los
datos y materiales requieren una sesión válida. No se añade Cloudflare Access
como segundo login en este bloque.

1. Seleccionar URL de preproducción y separación de datos. No anunciar como producción un frontend público que use cuentas y datos de pruebas sin una decisión explícita de aislamiento y operación.
2. Sustituir la exclusión DEV de las páginas de acceso por configuración explícita de despliegue del piloto, manteniendo fuera las maquetas y herramientas internas.
3. Separar configuración por entorno: host permitido en acceso, origen CORS, destino Supabase, confirmación y recuperación de correo. Evitar comodines de origen y retornos.
4. Verificar desde la URL alojada los flujos acordados, caché privada, cierre, denegación y restauración; distinguir evidencias locales y remotas. Documentar reversión.
5. Revisar privacidad, texto de alcance, monitorización básica y procedimiento del propietario. Autorizar por separado push y despliegue. No abrir altas ni hacer privado GitHub como efecto secundario.

## Criterio de entrega visible

Una URL HTTPS accesible desde otro dispositivo permite a un invitado autorizado entrar, consultar materiales, descargar y recuperar su avance. El correo vuelve a esa URL y los visitantes sin sesión no reciben contenido protegido. Hasta entonces, el piloto continúa local aunque las funciones y la base estén alojadas.

No se fija una fecha sin resolver URL, entorno y acceso al despliegue. Los pasos siguientes deben centrarse en estos bloqueos y no añadir nuevos temas por defecto.
