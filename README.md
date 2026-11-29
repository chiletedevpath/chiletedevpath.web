# Chilete DevPath Web

Web oficial de Chilete DevPath, proyecto de Adrian Pisco para documentar aprendizaje de tecnologias, proyectos y criterio tecnico.

Sitio publicado:

https://chiletedevpath.com/

## Objetivo

Presentar rutas de aprendizaje de tecnologías, proyectos y recursos con evidencia verificable.

## Estado de integración: 29/11/2026

El acceso de estudiantes permanece local, conectado a Supabase de pruebas. El registro de prueba está restringido a correos autorizados y requiere confirmación; no hay registro público en la web desplegada. Variables permite guardar y recuperar avance declarado. El primer tema de consola entrega diez archivos autenticados con hashes verificados, filtros y descarga; todavía no guarda progreso. Las fuentes originales de GitHub siguen públicas.

El estado vigente de esta etapa está en los registros [13](docs/plataforma/13-catalogo-y-progreso.md), [14](docs/plataforma/14-entrega-contenido.md), [15](docs/plataforma/15-migracion-contenido.md) y [16](docs/plataforma/16-primer-tema-privado.md). Un commit local no implica publicación. No repetir migraciones aplicadas ni cambiar la visibilidad de repositorios sin revisar sus consumidores.

## Antecedentes de integración

Las notas siguientes conservan el contexto de entregas previas; sus fechas y cantidades de pruebas no sustituyen el estado vigente anterior.

La incorporación de cuentas y avance se documenta en el [expediente de plataforma](docs/plataforma/README.md), con alcance, controles, evidencia, riesgos y criterios de publicación. El modelo distingue visitante, estudiante y propietario único. El registro público sigue cerrado; la autenticación solo está habilitada en el piloto local. Las referencias ISO y OWASP no constituyen una certificación ni una declaración de conformidad.

El [piloto de autenticación](docs/plataforma/02-entorno-y-autenticacion.md) incorpora una migración inicial para Supabase y pruebas de permisos con PostgreSQL aislado (`npm run platform:db:test`). La migración ya está aplicada en `chiletedevpath-pruebas` y el propietario completó login y TOTP reales desde el acceso local. También pasaron guardado de avance, aislamiento con dos estudiantes reales y entrega del correo de recuperación. El registro sigue cerrado; la web publicada no cambia.

La [pantalla local de acceso y MFA](docs/plataforma/03-acceso-local.md) está en `/acceso/`, solo durante desarrollo. La [recuperación de contraseña](docs/plataforma/05-recuperacion-de-acceso.md) usa PKCE y comprobación MFA. SMTP de Brevo Free está configurado en pruebas: la entrega real se confirmó y se observó acceso posterior con MFA. El propietario confirmó rechazo de la contraseña anterior, acceso con la nueva y rechazo del enlace reutilizado. Una prueba remota confirmó que el cierre global impide renovar una sesión previa de A sin afectar a B. «Comprobar sesión» retira los datos ante revocación reconocida, probado con respuestas simuladas; no hay cierre visual remoto instantáneo ni medición de caducidad JWT. Estas pantallas no se generan en producción.

El [guardado de avance de Fundamentos](docs/plataforma/04-avance-fundamentos.md) tiene una segunda migración probada localmente y aplicada en `chiletedevpath-pruebas`. El acceso local permite consultar y guardar el recorrido con confirmación y control de conflictos, y editar el nombre visible propio. Pasaron dieciséis pruebas de acceso, perfil, sesiones y avance con respuestas simuladas, guardado y recuperación del avance con el propietario e aislamiento por API con dos estudiantes reales. También se observó el nombre actualizado tras un nuevo acceso real. El estudiante sin autenticador puede usar su avance personal; administrar exige propietario y MFA. Registra recorridos declarados, no dominio del tema.

Presentar rutas de aprendizaje independientes, proyectos con contexto, recursos y criterios de publicacion responsable. Software y productividad con datos son las areas publicadas actualmente.

La web funciona como punto de entrada mas claro que un repositorio para personas que quieran aprender, revisar avance real o seguir el proyecto.

## Version actual

Mantenimiento local del 03/11/2026: política LF en `.gitattributes`, retirada de componentes y portadas sin consumidores, y módulo de Pseudocódigo ES/EN conectado a las rutas y a Recursos. Estos cambios requieren revisión y despliegue antes de considerarse publicados.

Integración local del 04/11/2026: Fundamentos incorpora «Del dato a una conclusión» en `/ruta/software/fundamentos/entrada-proceso-salida/` y Pseudocódigo continúa con «Decisiones a la vista» en `/ruta/software/pseudocodigo/decisiones/`, ambas también en inglés. Conservan las composiciones aprobadas y usan el tema y la navegación de la web. El caso de notas declara reglas propias, no una política institucional. La decisión recorre un algoritmo fijo, no interpreta código libre ni sustituye PSeInt. Las reflexiones no se envían, no se califican ni se conservan al recargar. Ambas actividades entran en la precarga offline. La integración de Fundamentos está aprobada; Pseudocódigo requiere revisión. Ninguna está publicada todavía.

Continuación local del 05/11/2026: Programación básica tiene página propia ES/EN en `/ruta/software/programacion-basica/`, con quince temas agrupados por nivel. Cada tema enlaza conceptos, ejemplos, prácticas y soluciones de Java y Scala; el material complementario de JavaScript y TypeScript solo aparece donde existe. Las soluciones se consultan después del intento. Los programas se ejecutan en el entorno del estudiante, no en el navegador. La página está conectada con Pseudocódigo y forma parte de la precarga offline; queda pendiente de revisión y publicación.

`V4.13.3`

- Fecha de revisión: 09/10/2026
- Estado: publicada; GitHub Pages y contacto verificados el 09/10/2026
- Sitio: https://chiletedevpath.com/

La versión se obtiene de `package.json`, que actúa como fuente principal para el identificador mostrado por la web.

## Tecnologias

- Astro
- HTML
- CSS
- JavaScript
- SVG estático basado en Lucide
- SVG propio
- SEO y vista previa social
- Google Fonts
- GitHub Pages
- GitHub Actions

## Estructura

```txt
chiletedevpath-web/
|-- public/
|   `-- assets/
|       `-- img/
|-- src/
|   |-- components/
|   |-- data/
|   |-- i18n/
|   |-- layouts/
|   |-- pages/
|   |-- scripts/
|   `-- styles/
|       |-- components/
|       |-- core/
|       `-- pages/
|-- worker/
|   |-- src/
|   |-- test/
|   `-- wrangler.jsonc
|-- .github/
|   `-- workflows/
|-- astro.config.mjs
|-- package.json
|-- README.md
`-- CHANGELOG.md
```

## Alcance actual

- Directorio de dos rutas: software (doce modulos) y productividad con datos (diez modulos), con estados y metricas derivados de los datos.
- Catalogo de nueve proyectos con identidad estable, filtros derivados y portadas panoramicas. Los destinos de Academia se comprobaron localmente; eso no garantiza disponibilidad remota.
- Páginas completas en español e inglés, con modo claro y oscuro y navegación adaptable.
- CSS organizado por núcleo, componentes y páginas, con carga específica según el contenido utilizado.
- Formularios semánticos protegidos con Turnstile y un Worker que valida, limita y entrega los mensajes a EmailJS.
- Metadatos SEO por página, `hreflang`, Open Graph bilingüe y datos estructurados de `WebSite` y `Person`.
- PWA controlada con caché versionada, fallback offline ES/EN y precarga tolerante de páginas y recursos locales.
- Sitemap generado automáticamente desde las rutas de Astro.
- Políticas editoriales, de seguridad, bienestar y uso responsable de IA.

## Decisiones de diseno

- Identidad visual inspirada en Chilete, Cajamarca, sin usar simbolos institucionales como marca propia.
- Paleta de verde profundo, turquesa, superficies claras y acentos secundarios contenidos.
- Paleta preparada para modo claro y modo oscuro.
- Ruta presentada como avance progresivo, con practica y evidencia esperada.
- Navegacion centrada en Inicio, Rutas, Recursos y Proyectos; Sobre y Criterios en el menu secundario. Redes y contacto permanecen en el footer, sin modulo de Comunidad.
- Heroes compartidos en ritmo y tipografia, con imagenes tecnologicas propias por seccion. Las imagenes generadas son ilustraciones, no evidencia del funcionamiento de los proyectos.
- Separacion entre aprendizaje, evidencia academica, portafolio futuro y criterios de publicacion segura.
- La PWA prioriza consulta offline del contenido público; los formularios y servicios externos continúan requiriendo conexión.

## Validacion realizada

- Build educativo local: 28 paginas estaticas. Excel incorpora diez modulos y doce libros, con paginas ES/EN; publicacion remota por verificar.
- Worker: once pruebas automatizadas; cliente de contacto: cinco. No sustituyen la prueba del servicio externo.
- Heroes: ES/EN, ambos temas y 320/768/1440 px sin desbordamiento ni imagenes ausentes.
- `npm audit`: sin vulnerabilidades reportadas en la revision local de dependencias; no es una auditoria exhaustiva de seguridad.
- Once pruebas de navegador cubren tecnologias agrupadas, color de redes, Excel, filtros, teclado, tema, movil con movimiento reducido y offline ES/EN.
- Movimiento reducido y contraste revisados segun el informe de cierre. Pendientes: instalacion en un dispositivo real y teclado dentro de un desafio interactivo exitoso de Turnstile. No se declara conformidad WCAG completa.

## Desarrollo y comprobaciones

Requiere Node.js 24 y npm, como el workflow de despliegue.

```sh
npm ci
npm run dev
npm run modules:check
npm run data:check
npm run data:typecheck
npm run worker:test
npm run contact:test
npm run build
npm run pwa:check
npx playwright install chromium
npm run ui:test
```

`npm run preview` permite revisar el build. La rama de migracion no se publica
automaticamente: el workflow despliega desde `main` o por ejecucion manual.
No hacer push de cierre ni desplegar sin aprobacion del propietario.

## Formularios protegidos

La configuracion utiliza Cloudflare y EmailJS sin contratar servicios de pago. El navegador conoce la clave publica de Turnstile y el endpoint; los secretos pertenecen al Worker. Los limites de los proveedores se consultan en sus paneles y no se prometen envios ilimitados.

Configuración requerida antes de publicar:

1. Verificar el widget existente para `chiletedevpath.com`; no crear otro innecesariamente.
2. `PUBLIC_TURNSTILE_SITE_KEY` puede configurarse en GitHub Actions. `src/data/contact.js` contiene el fallback publico y el endpoint actual.
3. Registrar `TURNSTILE_SECRET` y `EMAILJS_PRIVATE_KEY` como secretos en Cloudflare. `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID` y `EMAILJS_PUBLIC_KEY` son identificadores no secretos configurados en `worker/wrangler.jsonc`.
4. `npm run worker:check` realiza un dry-run. `npm run worker:deploy` publica y solo se ejecuta con autorizacion.
5. El Worker admite el origen de produccion, no localhost. La ausencia de envio en preview local no demuestra un fallo del servicio publicado; no ampliar permisos permanentemente para probarlo.

Una entrega controlada fue confirmada por el propietario. Antes del cierre se
debe verificar el flujo con la compilacion que se publicara. El rate limiter
local aplica tres intentos por minuto por IP, independientemente del correo.
Usuarios de una red compartida comparten esa cuota. No es una cuota diaria
global ni garantia de impedir todo abuso; Turnstile sigue siendo obligatorio.

El cliente espera hasta 25 segundos para cubrir los tiempos del Worker y un
margen de red. Si se pierde la conexion, muestra entrega no confirmada: no
asegura que el mensaje haya fallado ni invita a reenviarlo inmediatamente.

Las pruebas de navegador no envian correos y bloquean Turnstile. Comprueban
filtros, teclado, tema persistente, movil con movimiento reducido y consulta
offline en ES/EN. No sustituyen la prueba manual del widget ni la instalacion
de la PWA en un dispositivo real.

### Control de la cuota de correo

Revisar el consumo en el panel de EmailJS durante el uso del formulario y
despues de cambios de configuracion. Una respuesta automatica puede consumir
otro envio ademas del mensaje principal. El limite por IP no controla el
consumo mensual global. No se ha implementado un contador mensual distribuido.
Si el consumo se aproxima a la cuota gratuita, desactivar temporalmente el
servicio de contacto desde el proveedor y conservar el contacto por correo
del footer; comprobar despues que el formulario informa el fallo sin exito
falso. No contratar ampliaciones ni activar facturacion automaticamente.

Los valores locales se toman de `.env` y `worker/.dev.vars`; ambos están excluidos de Git. Los archivos `.env.example` y `worker/.dev.vars.example` solo documentan nombres y no contienen credenciales reales.

## Documentacion de migracion

`docs/migracion/` conserva decisiones y evidencias por hito. Los informes
anteriores son historicos: el estado de cierre vigente se consulta en
`docs/migracion/12-auditoria-final.md`. No confundir un build correcto con
autorizacion de despliegue ni con certificacion de accesibilidad.

## Criterio editorial

El contenido debe mantenerse alineado con las politicas de Chilete DevPath: autoria clara, uso responsable de IA, publicacion segura y bienestar en el aprendizaje tecnico.

## Autor

Adrian Pisco - Chilete DevPath.
