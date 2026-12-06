# Salida del piloto alojado

## Excel publicado en el piloto: 05/12/2026

Se aplica la importación transaccional en `chiletedevpath-pruebas` después de
confirmar cero registros previos de Excel. Resultado remoto: diez módulos,
doce libros, diez actividades nuevas y coincidencia de los doce tamaños y
SHA-256 originales. RLS permanece activo y `anon` no tiene permiso SELECT sobre
`learning_content`. No repetir `excel-import.sql`.

`node scripts/check-content-remote.mjs --excel` verifica con la cuenta ficticia A
las doce descargas desde el origen HTTPS del piloto, sus hashes, el rechazo de
sesión ausente o inválida, `no-store` y las 27 actividades habilitadas. El comando
no modifica avances ni usa claves administrativas. Pasó contra el servicio real.

Publicado el frontend de `b8e9834` exclusivamente en `chiletedevpath-piloto`, versión
Cloudflare `eb8aa8be-ee0e-48ba-96e5-9266759a531a`, disponible en
`https://piloto.chiletedevpath.com/ruta/excel/`. El HTML de acceso alojado coincide
exactamente con el artefacto local y conserva `no-store`, `SAMEORIGIN` y
`X-Robots-Tag: noindex, nofollow, noarchive`.

En Chrome se verificó acceso real con la cuenta ficticia A: un módulo restringido
abre el login superpuesto, conserva la URL del catálogo y carga el tema solicitado.
La descarga de `03-directorio-limpio.xlsx` conserva tamaño y hash originales.
Se guardó una única actividad de esa cuenta como iniciada y se reconsultó desde
el servidor con estado «En curso». No se marcó como terminada ni se modificaron
respuestas o cuentas personales. El cierre de sesión retiró los libros visibles.

La web principal y `main` no cambian; este último conserva
`5871633d1d7ae138898a5d2185acf6d426260f9a`. El registro público sigue cerrado.
La revisión del propietario se realiza sobre esta URL del piloto, no sobre
localhost ni sobre una maqueta. Los demás módulos sin materiales publicados,
la recuperación de MFA y la privacidad de GitHub mantienen su alcance pendiente.

## Conexión local de Excel y avance global: 04/12/2026

El cliente incorpora los diez temas de Excel en Materiales y en Mi camino, con
selector por curso en escritorio y selector de temas en móvil. El acceso a un
módulo restringido de Excel conserva el diálogo de login y la URL del catálogo;
tras autenticarse abre el tema solicitado. Los tres módulos básicos mantienen
su acceso público anterior.

Los libros se solicitan al handler existente con el JWT del estudiante. El cliente
valida actividad, módulo, versión, idioma, formato, nombres autorizados, duplicados,
longitud, cabecera ZIP y SHA-256 antes de ofrecer cualquier descarga. No interpreta
ni ejecuta el libro en el navegador. El cierre de sesión aborta solicitudes, retira
archivos y revoca URLs temporales; una respuesta atrasada no restaura contenido.

El avance usa la RPC existente, revisión esperada e identificador de reintento.
Descargar no guarda avance. La consulta fallida mantiene el estado desconocido y
bloquea el guardado. El resumen reúne las 27 actividades configuradas con progreso:
Fundamentos, dieciséis de Programación básica y diez de Excel. No cuenta módulos
planeados, no guarda respuestas y no representa calificaciones. Solo muestra un
total cuando todas las consultas han terminado correctamente.

Verificación: 75 pruebas de interfaz con servicios simulados, 36 de la web pública, 35 unitarias,
importación PostgreSQL aislada con doce hashes exactos, datos, tipos, formato,
tamaño de módulos y compilaciones pública (36 páginas) y piloto (40) correctas.
Revisión visual en 1440 y 390 píxeles, temas claro y oscuro. Las pruebas de transporte
usan bytes sintéticos; las de PostgreSQL contrastan los doce libros originales.

Pendiente remoto: la sesión del editor SQL de `chiletedevpath-pruebas` venció.
No se ha aplicado `excel-import.sql` ni desplegado este cliente. No publicar este
artefacto antes de cargar y verificar los diez módulos, las doce descargas y su
avance en el proyecto de pruebas. El piloto alojado conserva la versión anterior.
No se cambia `main`, el registro, Auth, RLS ni las credenciales.

## Preparación de Excel: 04/12/2026

`node scripts/prepare-excel-content.mjs` prepara diez módulos y doce libros XLSX
desde la lista explícita de `excel-practices.js`. Conserva los bytes originales;
no recalcula ni modifica fórmulas. Genera SQL transaccional y manifiesto SHA-256
únicamente en `.local-content/`, excluido de Git y del artefacto web. No realiza
peticiones remotas. Una importación repetida falla en lugar de sobrescribir filas.

`node scripts/prepare-excel-content.mjs --check` compara manifiesto e importación
con los archivos originales. `npm run platform:db:test -- --excel` valida la carga
en PostgreSQL desechable sin red ni puertos: diez módulos, doce archivos recuperados
con tamaño y hash exactos, rechazo de duplicados y pruebas existentes de permisos,
concurrencia y restauración local. Ambos comandos y 34 pruebas unitarias pasaron.
La inspección de los doce contenedores XLSX no encontró macros, objetos incrustados,
ActiveX ni relaciones externas. Esto no certifica sus fórmulas ni sustituye un
análisis antimalware.

Estado: preparación local, sin carga en Supabase ni despliegue. No se anuncia Excel
como material privado publicado ni se suma al progreso global todavía. Se mantienen
los tres módulos básicos abiertos. Siguen la descarga autenticada con validación de
integridad, el registro explícito de avance y el resumen de actividades publicadas;
después corresponde validar y aplicar la carga solo en el proyecto de pruebas.

## Mantenimiento y reconciliación: 04/12/2026

Se corrige GHSA-37g9-w4hg-h9qr en las herramientas de desarrollo mediante la
actualización de Wrangler 4.157.0 a 4.171.0. Miniflare queda en
5.20261201.0-beta y la única copia de `ws` pasa de 8.21.0 a 8.23.1. No se añaden
overrides ni se desactiva la auditoría. `npm ci` y `npm run dependencies:check`
confirman una instalación reproducible y cero vulnerabilidades notificadas.
No se afirma haber reproducido un ataque ni que este cambio sea una auditoría
de seguridad completa del sitio publicado.

Referencia del lockfile reconciliado, SHA-256:
`5c0a04bfbbd9505046a4108731e059458a673d272d2abe3ff6f5b8128f0bc833`.
La corrección está en `030012d`; la integración de los seis commits ya publicados
de proyectos está en `99527b8`, dentro de `entrega/piloto-acceso`, no en `main`.

Los siete archivos locales de proyectos y sus dos imágenes se respaldaron antes
de integrar. El resultado se comparó con el respaldo: archivos idénticos e imágenes
con el mismo hash. No se descartó trabajo. Se conserva el stash local
`4c44f14215348800f2d9a7916a1873fa81de5936`; no debe reaplicarse sin comparación,
porque sus cambios ya están incluidos en los commits integrados.

El índice de plataforma y el expediente 11 distinguen ahora estado vigente y
antecedentes. Las importaciones existentes no deben repetirse. El siguiente bloque
funcional es Excel y el progreso global; la apertura de registro, recuperación de
MFA, restauración remota y privacidad de GitHub siguen pendientes según el índice.

No se ejecuta un nuevo despliegue en este mantenimiento. El piloto alojado conserva
la versión publicada el 03/12; la sincronización autorizada afecta solo a la rama
remota del piloto. `main` permanece en `5871633d1d7ae138898a5d2185acf6d426260f9a`.

Verificación del conjunto reconciliado: 36 pruebas de la web pública, 68 de interfaz
de plataforma con servicios simulados, 32 unitarias de plataforma, 12 del Worker,
cinco de contacto y cinco de PWA aprobadas. Instalación limpia, auditoría, datos,
tipos, formato, tamaño de módulos, PWA, ambas compilaciones y simulaciones de los
dos Workers conformes. No se abrieron cuentas, no se modificó Supabase y no se
ensayó una restauración remota durante este mantenimiento.

## Login compacto: 03/12/2026

Se reduce el diálogo a marca, curso, modos de acceso y campos. Se retiran de la
vista inicial los títulos duplicados, el contexto repetido y los mensajes técnicos;
los errores y estados de operación siguen visibles. Se conserva la sesión opcional
de 30 minutos con una advertencia breve. El registro indica invitación y mantiene
el aviso de privacidad desplegable, sin modificar la autorización de correos.

El diálogo mide como máximo 460 por 640 píxeles antes de autenticarse; el espacio
personal conserva su vista ampliada. Se verificaron las capturas de escritorio y
móvil en ambos temas, con el botón principal visible. Diecinueve pruebas enfocadas
aprobadas; formato y compilación del piloto correctos. No hay cambios de Auth ni RLS.

Publicado `8bc497d` en el Worker del piloto, versión
`1824dfa7-c599-4d36-a278-d564209cfe80`. Chromium confirmó el formulario compacto
alojado en 1440, 390 y 320 píxeles, URL conservada, avisos iniciales retirados y
sin desbordamiento horizontal. No se introdujeron credenciales. `main` conserva
`f30fbd40ee46e59932f816d66a70e240553c3eed`.

## Acceso superpuesto: 03/12/2026

En el piloto, los enlaces al acceso abren un diálogo nativo sobre la página actual.
El formulario real se reutiliza en un iframe del mismo origen; no se duplica Auth,
MFA ni registro. La URL principal, el módulo seleccionado y la posición de lectura
se conservan. Sin JavaScript, los enlaces mantienen su destino `/acceso/`.

El diálogo permite cerrar desde el botón, Escape dentro o fuera del formulario y
«Continuar sin cuenta». Devuelve el foco al enlace original y descarga el documento
del iframe al cerrar. Cerrar no invoca una revocación remota de sesión; el opt-in
de sesión de pestaña conserva su política existente. Tras autenticarse, el espacio
se muestra en el diálogo ampliado; una actividad solicitada se abre después de que
el cliente personal esté listo. Los módulos sin contenido siguen indicándolo.

Los mensajes entre ventanas contienen solo estado visual, cierre o retorno de foco,
nunca credenciales ni tokens. El padre valida origen y ventana emisora. La protección
de encuadre cambia de DENY a SAMEORIGIN junto con CSP `frame-ancestors 'self'`, para
permitir esta presentación únicamente dentro del mismo sitio. RLS, validación de
sesión y `no-store` no cambian. El diálogo no se renderiza en la compilación pública.
La comprobación al volver a la pestaña se transmite desde la ventana principal;
enfocar un campo del iframe no se confunde con regresar a la pestaña.

Verificación previa: 32 pruebas unitarias, 39 de plataforma enfocadas y ocho de
regresión pública aprobadas. Se probaron login y MFA simulados, restauración,
cierre de sesión, revocación, avance, registro, foco, Escape y ambos temas en
1440, 390 y 320 píxeles. Formato y tamaño de módulos conformes; las compilaciones
pública y del piloto finalizaron correctamente. No se enviaron credenciales reales.

Publicado el commit `318d9f9` únicamente en el piloto. Versión de Cloudflare:
`a99e1a2c-05d1-4867-8ec3-a1a01245d491`. La comprobación HTTPS y con Chromium
confirmó el formulario real dentro del diálogo, URL principal conservada, cierre
y ausencia de desbordamiento en 1440, 390 y 320 píxeles, sin errores JavaScript.
Se revisó la captura móvil. Las cabeceras remotas devuelven SAMEORIGIN,
`frame-ancestors 'self'` y `private, no-store`. No se iniciaron sesiones reales.
La web principal respondió 200 y `main` mantuvo
`f30fbd40ee46e59932f816d66a70e240553c3eed`; no hubo push ni integración.

## Publicación de Mi camino: 03/12/2026

Se publicó el commit `2a2e588` en el Worker `chiletedevpath-piloto`, exclusivamente
en `piloto.chiletedevpath.com`. Versión:
`87f9b5bf-1cc8-4399-a7dc-8845168cd77a`.

La comprobación alojada confirmó HTTP 200, el acceso «Mi camino» y la retirada de
la franja bajo el hero. Chromium verificó 1440, 390 y 320 píxeles sin desbordamiento
horizontal ni errores JavaScript, los quince títulos de Programación básica sin
enlaces externos a sus materiales y el formulario de acceso disponible. Se revisó
la captura móvil. No se inició sesión ni se enviaron formularios; se conserva el
recorrido de aceptación realizado anteriormente por el usuario.

El acceso devuelve `Cache-Control: no-store, max-age=0, private` y
`X-Robots-Tag: noindex, nofollow, noarchive`. La web principal respondió HTTP 200
y `main` conservó `f30fbd40ee46e59932f816d66a70e240553c3eed` antes y después.
No se ejecutó push ni integración a `main`. Los 15 temas y 212 archivos ya se habían
verificado en Supabase durante la importación registrada abajo; esta publicación
no repite la importación ni constituye una nueva prueba autenticada de cada archivo.

Los puntos de nombre y publicación quedan completados. La conexión del resto del
currículo está avanzada con Programación básica, pero siguen pendientes Excel y
los otros módulos. GitHub no cambió de visibilidad.

## Mi camino y Programación básica: 02/12/2026

El acceso del encabezado se denomina «Mi camino» (My path en inglés). Se mantiene
el bloque inicial de dos temas y una práctica; los otros trece temas aparecen
en una continuación desplegable y en el selector de materiales. El resumen de
tres actividades sigue correspondiendo solo al bloque inicial, no a todo el curso.

Se importaron trece temas adicionales en `chiletedevpath-pruebas`, sin actualizar
filas existentes ni modificar cuentas, RLS, permisos o funciones. Una transacción
insertó el contenido y sus actividades de avance. La consulta posterior confirmó
quince temas, 212 archivos, todos los hashes SHA-256 válidos y RLS habilitado.
Los trece nuevos registros de actividades están habilitados. El laboratorio raíz
de Integración se admite por nombre explícito, no mediante rutas arbitrarias.

Preparación reproducible: `node scripts/prepare-programming-expansion.mjs` genera
SQL y manifiestos ignorados en `.local-content`; no publica nada. La importación
se valida con `npm run platform:db:test -- --expansion` en PostgreSQL desechable.
El SQL falla ante duplicados y no debe repetirse sobre esta carga ya aplicada.

Esta ampliación completa los materiales de Programación básica, no todos los
módulos del catálogo. Excel y los demás módulos con cuenta siguen pendientes de
una incorporación específica. GitHub permanece sin cambios por indicación del usuario.

Antes de publicar: 32 pruebas unitarias y 33 de interfaz enfocadas aprobadas,
además de la suite SQL con importación atómica, restauración aislada y concurrencia.
Formato, tipos, datos y tamaño de módulos conformes; compilación del piloto y
simulación del despliegue correctas. Estas pruebas no vuelven a solicitar al usuario
el recorrido de aceptación ya realizado ni equivalen a ejecutar todos los programas.

## Acceso desde el catálogo en revisión local: 02/12/2026

El encabezado ofrece «Mi aula» en desarrollo y en la compilación aislada del
piloto, con acceso visible en móvil sin abrir el menú. Se retira la franja bajo
el hero y su componente obsoleto. El registro sigue en la pantalla de acceso.

El catálogo conserva todos los títulos: cinco módulos introductorios abiertos
y diecisiete con cuenta. En el piloto, estos últimos llevan al acceso con un
identificador de módulo validado contra el catálogo, no con una URL de retorno
arbitraria. Excel deja de ofrecer descargas externas para los módulos con cuenta.
El temario de Programación básica mantiene sus objetivos públicos; sus dos temas
importados se abren en el aula y el resto indica publicación pendiente. El login
no convierte contenido todavía no importado en material disponible.

Las APIs autenticadas y sus permisos no cambian. Esta revisión organiza el acceso
desde la web; no privatiza GitHub ni impide consultar copias públicas del material
fuera de ella. La visibilidad del repositorio queda expresamente pendiente por
decisión del usuario. No se modifica `main` ni se despliega esta revisión.

Verificación: nueve pruebas enfocadas del piloto y once de regresión pública
aprobadas; formato, tipos y tamaño de módulos conformes. Compilaciones pública
y del piloto correctas. Capturas del encabezado en 1440, 390 y 320 píxeles, ambos
temas, sin desbordamiento y con acceso visible junto a la marca en móvil.

## Recorrido de estudio en revisión local: 02/12/2026

La siguiente iteración organiza Programación básica como un bloque inicial:
consola, tipos y práctica de cambios de estado. Reutiliza las tres actividades
existentes, sus versiones y sus permisos; no presenta los quince temas del
currículo como migrados. El temario completo conserva su destino público.

La vista del módulo muestra objetivos y el estado consultado de cada actividad.
El resumen cuenta únicamente registros marcados como terminados; no califica
aprendizaje. Si una consulta falla, el indicador permanece sin confirmar y no
se representa como cero. El siguiente paso permite estudiar, continuar o repasar.

Cada tema conserva la carga autenticada, verificación de hashes y descarga. La
secuencia de guía, ejemplos, prácticas y contraste utiliza los filtros de los
materiales existentes. La práctica de Variables sigue siendo el ejercicio ya
almacenado en Supabase, no un intérprete de código. Los cambios de pantalla no
guardan ni completan actividades automáticamente.

Los cambios de avance actualizan el resumen en memoria desde el cliente de
progreso existente. Este estado de presentación no concede acceso ni sustituye
Auth o RLS; se reinicia al salir. No se añaden migraciones, seguimiento de visitas,
notas privadas ni credenciales al frontend. Los cuerpos de los materiales siguen
fuera del bundle público.

Se reutilizan fuentes y colores de la web pública; se retira el resumen duplicado
de continuación. Esta iteración se prueba con proveedores simulados antes de una
revisión alojada con cuentas dedicadas. No está publicada y no autoriza integración
en `main`, apertura de registro ni migración de cuentas a producción.

Verificación local del 02/12: 32 pruebas unitarias, 59 de interfaz de plataforma
con proveedores simulados y 36 de la web pública aprobadas. Revisión visual del
módulo en 1440, 390 y 320 píxeles, ambos temas, y del visor de materiales en
escritorio. Formato, datos, tipos y tamaño de módulos conformes. Las compilaciones
pública (36 páginas) y del piloto (40 páginas) finalizaron correctamente; el
artefacto del piloto no se desplegó. Esto no sustituye una aceptación alojada con
cuentas reales.

## Mantenimiento publicado: 01/12/2026

Los commits de mantenimiento `1e7296f` y `ec92c6d` se sincronizaron en
`entrega/piloto-acceso`. El piloto se reconstruyó con Astro 7.4.13 y se desplegó
en el Worker independiente. Versión de Cloudflare:
`359e9bd3-c864-444e-8865-9e0c3e8450c3`.

La comprobación posterior confirmó HTTP 200 en acceso y los tres retornos de
correo, `no-store` y exclusión de indexación; las tres rutas de maquetas retiradas
respondieron 404. Chromium cargó el login en 1440, 390 y 320 píxeles sin errores
JavaScript, desbordamiento horizontal ni enlaces a las maquetas. Los preflight
de las dos funciones de Supabase conservaron el origen HTTPS exacto del piloto.
No se iniciaron sesiones ni se enviaron formularios durante esta comprobación.

El control de dependencias reportó cero vulnerabilidades. `main` conserva el SHA
`f30fbd40ee46e59932f816d66a70e240553c3eed` y la web principal respondió HTTP 200.
No se modificaron Supabase, registro, cuentas ni el despliegue de producción.
Las verificaciones y aceptaciones del 30/11 se conservan como antecedentes.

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

### Mantenimiento de código y archivos

La revisión del 30/11/2026 inventarió 331 archivos versionados y comprobó los
destinos locales de enlaces en 38 documentos Markdown. Se retiraron doce archivos
obsoletos: las dos rutas de maquetas, su componente, dos scripts, dos hojas de
estilo y una prueba exclusiva de maqueta; además, tres componentes sin consumidores
y la hoja de criterios sustituida por la composición editorial. El panel real,
sus pruebas de permisos y la comprobación de 404 para las rutas retiradas permanecen.

El README y los registros de catálogo y temas se actualizaron para no describir
como local o pendiente lo que ya está importado, alojado y aceptado. Los documentos
históricos se conservan identificados como tales. No se eliminaron imágenes con
rutas dinámicas, migraciones, pruebas SQL, credenciales ni paquetes privados de
importación. La caché npm local antigua y `debug.log` se retiraron como artefactos
regenerables; no eran parte del repositorio remoto.

Las pruebas de plataforma usan por defecto el puerto 4401, coherente con el alta
restringida. La comprobación de entrega genera el build público antes de sus
pruebas y también comprueba el artefacto del piloto sin desplegarlo. El formateador
cubre ahora sus dos configuraciones omitidas y se excluyen los artefactos generados.
Git ignora las variantes `.env*` salvo `.env.example`.

Astro pasó de la versión resuelta 7.3.8 a 7.4.13 para retirar los avisos de
dependencias reportados por npm. La web es estática y no usa el adaptador Node
afectado por el aviso del endpoint de imágenes; no se afirma una explotación
observada. La actualización conserva los mismos destinos y contratos. El control
de dependencias se incorpora a CI y a las comprobaciones de entrega, con bloqueo
de alertas moderadas o superiores. No se ejecutó un upgrade general de bibliotecas
ni se publicó la limpieza durante la auditoría. Su despliegue posterior se registra
en el estado del 01/12 al inicio de este documento.

Comprobaciones posteriores: 36 pruebas de navegador públicas y 57 de plataforma;
31 unitarias de plataforma, 12 del Worker, cinco del cliente de contacto y cinco
de PWA; suite SQL aislada con restauración; datos, tipos, tamaño de módulos y
formato. El build público genera 36 páginas y el del piloto 40. El dry-run del
piloto pasó. `npm audit` no reportó vulnerabilidades después de actualizar Astro.
Se conservaron los archivos de configuración privados y los paquetes locales.
Estas comprobaciones no son una prueba de penetración ni validan cambios remotos:
durante la auditoría no se desplegó el mantenimiento. La comprobación alojada
posterior está registrada por separado al inicio del documento.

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
