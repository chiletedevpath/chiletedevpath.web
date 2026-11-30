# Salida del piloto alojado

## Alcance congelado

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
`wrangler whoami` indica que no hay sesión activa; falta autorización interactiva
mediante `npx wrangler login` desde la raíz de este repositorio. No se han cambiado
DNS, funciones remotas ni retornos de Supabase. La siguiente comprobación será
identificar la cuenta y zona autorizadas antes de enlazar el subdominio.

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
