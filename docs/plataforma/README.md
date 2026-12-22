# Plataforma de estudiantes

**El piloto alojado está en pausa desde el 17/12/2026.** Véase el
[estado operativo](#estado-operativo-piloto-alojado-en-pausa).

## Estado previo a la pausa: 05/12/2026

El [piloto alojado](18-salida-piloto.md) está publicado en `https://piloto.chiletedevpath.com/`. «Mi camino» y los módulos con cuenta abren el login sobre la página, sin cambiar la URL principal. Programación básica tiene quince temas y 212 archivos importados; Excel incorpora diez temas y doce libros. El resumen global reúne 27 actividades con avance. El bloque inicial de programación conserva aparte su resumen de dos temas y una práctica. No repetir las importaciones.

El expediente 01–12 conserva decisiones y evidencias de fases anteriores. El estado alojado vigente y las versiones publicadas se registran en [18 · Salida del piloto](18-salida-piloto.md). Los documentos 13–17 describen los contratos y la evolución de contenido y avance. Una instrucción histórica no autoriza repetir una migración o importación. La web pública sigue separada del piloto y no incorpora todavía el acceso de estudiantes.

El registro sigue restringido a correos autorizados en Supabase de pruebas. Excel y el resumen global están publicados en el piloto; la carga remota, las descargas y un guardado propio se verificaron con una cuenta ficticia. Queda la revisión del propietario sobre la versión alojada. Las aceptaciones previas de acceso, avance y recuperación no equivalen a probar cada versión con cuentas personales. Los otros módulos restringidos siguen pendientes. La privacidad de GitHub está aplazada por decisión del propietario. No se autoriza registro público ni se declara certificación o ausencia de vulnerabilidades.

| Control documental      | Valor                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------- |
| Identificador           | CDP-PLAT-00                                                                        |
| Revisión documental     | 1.5                                                                                |
| Fecha de revisión       | 2026-12-05                                                                         |
| Responsable y aprobador | Propietario de Chilete DevPath                                                     |
| Estado documental       | Actualizado con aceptación del piloto restringido                                  |
| Estado del producto     | Piloto alojado con servicios de pruebas; no autorizado para registro público        |
| Clasificación           | Documentación técnica publicable, sin secretos ni evidencias personales            |

## Objetivo y alcance

Definir y verificar acceso, perfil propio, autorización, avance de Fundamentos,
materiales y avance por actividad de Programación básica y recuperación de
contraseña. La web pública sigue siendo independiente del piloto.
Incluye Astro, alojamiento independiente del piloto en Cloudflare, Supabase
`chiletedevpath-pruebas` y Brevo para correo de
autenticación. EmailJS permanece como servicio de contacto, fuera de este flujo.

No incluye certificación, un SGSI completo, evaluación legal, publicación de
cuentas, recuperación de MFA perdido, aplicaciones móviles ni administración
general de estudiantes en producción. El piloto incorpora un panel descrito
en CDP-PLAT-07, con migración aplicada y prueba confirmada por el propietario. El entorno alojado usa una rama llamada `main PRODUCTION`
en el proveedor, pero el proyecto acordado es de pruebas; no es el despliegue web.

El propietario asume desarrollo, operación y aprobación. No existe revisión
independiente ni se presenta como segregación de funciones. La aprobación de una
pantalla no equivale a autorizar registro público o aceptar todos los riesgos.

## Documentos y fuente de verdad

| ID          | Documento                                                | Responsabilidad                                                                          |
| ----------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| CDP-PLAT-01 | [Cuentas y permisos](01-cuentas-y-permisos.md)           | Modelo y permisos previstos                                                              |
| CDP-PLAT-02 | [Entorno y autenticación](02-entorno-y-autenticacion.md) | Infraestructura y migraciones aplicadas                                                  |
| CDP-PLAT-03 | [Acceso local](03-acceso-local.md)                       | Flujo de acceso, perfil y privacidad de sesión                                           |
| CDP-PLAT-04 | [Avance de Fundamentos](04-avance-fundamentos.md)        | Contrato de datos y pruebas de aislamiento                                               |
| CDP-PLAT-05 | [Recuperación](05-recuperacion-de-acceso.md)             | Correo, PKCE, cambio y limitaciones                                                      |
| CDP-PLAT-06 | [Operación segura](06-operacion-segura.md)               | Procedimientos, incidentes y publicación                                                 |
| CDP-PLAT-07 | [Panel del propietario](07-panel-propietario.md)         | Migración aplicada; prueba remota confirmada por propietario                             |
| CDP-PLAT-08 | [Ciclo de cuenta](08-ciclo-de-cuenta.md)                 | Función y migración desplegadas en pruebas; borrado integral pendiente                   |
| CDP-PLAT-09 | [Métricas educativas](09-metricas-educativas.md)         | Migración remota aplicada; denegación al estudiante comprobada                           |
| CDP-PLAT-10 | [Integración local](10-integracion-local.md)             | Navegación y práctica conectadas; sin publicación de cuentas                             |
| CDP-PLAT-11 | [Estado de entrega](11-estado-de-entrega.md)             | Estado consolidado, continuidad optativa y bloqueos reales de publicación                |
| CDP-PLAT-12 | [Interfaces locales](12-interfaces-locales.md)           | Registro, espacio de estudiante y administración para revisión visual, sin altas remotas |
| CDP-PLAT-13 | [Catálogo y progreso](13-catalogo-y-progreso.md) | Contratos de actividades y permisos |
| CDP-PLAT-14 | [Entrega de contenido](14-entrega-contenido.md) | Acceso autenticado a materiales |
| CDP-PLAT-15 | [Migración de contenido](15-migracion-contenido.md) | Preparación de contenido privado |
| CDP-PLAT-16 | [Primer tema privado](16-primer-tema-privado.md) | Antecedente de la primera importación |
| CDP-PLAT-17 | [Temas reutilizables](17-temas-reutilizables.md) | Formato de materiales y evolución del visor |
| CDP-PLAT-18 | [Salida del piloto](18-salida-piloto.md) | Estado alojado vigente, versiones, pruebas y pendientes |

Esta matriz registra el estado global. Los documentos especializados describen
contratos y procedimientos; sus secciones históricas no sustituyen el estado
actual. Código y migraciones son la referencia ejecutable. Toda discrepancia se
resuelve revisando la implementación, no eligiendo el texto más favorable.

## Referencias y límites de aplicación

| Referencia adoptada                                           | Uso en este piloto                                                             | Límite                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| [ISO/IEC 27001:2022](https://www.iso.org/standard/27001)      | Organización de responsabilidades, riesgos y evidencias                        | No se ha establecido ni auditado un SGSI conforme a la norma |
| [ISO/IEC 27002:2022](https://www.iso.org/standard/75652.html) | Orientación de controles de acceso, secretos y operación                       | No se declara cobertura de todos los controles               |
| [ISO/IEC 25010:2023](https://www.iso.org/standard/78176.html) | Requisitos de calidad medibles                                                 | No hay evaluación integral de todas sus características      |
| [OWASP ASVS 5.0.0](https://asvs.owasp.org/)                   | Referencia para verificación técnica de autenticación, autorización y sesiones | No se declara nivel ASVS alcanzado                           |

Se consultaron las fichas públicas ISO y el estándar público OWASP. Las relaciones
indicadas son temáticas, no una correspondencia validada cláusula por cláusula.
Los identificadores CDP siguientes son internos, no números de controles ISO o
ASVS. Una evaluación formal requerirá alcance, requisitos aplicables y evidencia
por requisito. No se utilizará «cumple ISO» o «certificado» para describir este piloto.

Las políticas editoriales y de publicación segura del sitio siguen aplicando;
su implementación pública se mantiene en `src/data/recursos.js`. No sustituyen
una política específica de privacidad de cuentas y conservación, aún pendiente.

## Estados de evidencia

- **Implementado:** existe código o configuración; por sí solo no prueba eficacia.
- **Verificado local:** comprobado en PostgreSQL aislado o navegador simulado.
- **Verificado remoto:** observado contra el proyecto de pruebas real.
- **Confirmado por usuario:** resultado comunicado por el propietario, no observado automáticamente.
- **Pendiente:** no hay evidencia suficiente para la condición indicada.

Cada comprobación conserva su fecha y entorno en el documento correspondiente;
los ensayos de noviembre no equivalen a una nueva ejecución en cada edición.
El 05/12/2026 se verificó la restauración local ampliada de nueve tablas, datos y
contratos de seguridad. La copia y restauración del proyecto remoto siguen
pendientes. Ninguna evidencia es una garantía permanente. Las capturas
locales son auxiliares y pueden desaparecer; no se usan como único registro.

## Matriz de controles y aceptación

| ID interno / tema           | Criterio de aceptación                                                             | Implementación / evidencia                                                              | Estado y límite                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| CDP-AC-01 / autorización    | Ningún estudiante lee o modifica avance ajeno                                      | RLS, RPC, `supabase/tests/progress.sql`, `scripts/test-platform-api.mjs`                | Verificado local y remoto con dos estudiantes; no implica auditoría completa de API                                     |
| CDP-AC-02 / propietario     | Solo propietario activo con AAL2 accede a función administrativa                   | `202611050001_accounts.sql`, pruebas SQL, acceso del propietario                        | Verificado local y remoto; nombre visible no concede rol                                                                |
| CDP-ID-01 / perfil          | Solo titular modifica `display_name`, nunca identidad o rol                        | RLS y privilegios por columna; `tests/platform/progress.spec.js`                        | Local y nombre recuperado en acceso real; edición cruzada cubierta en SQL                                               |
| CDP-AU-01 / autenticación   | Correo confirmado; TOTP existente requerido por la interfaz                        | `access.js`, `tests/platform/access.spec.js`                                            | Local y acceso real con MFA; correo de alta pública no probado                                                          |
| CDP-RC-01 / recuperación    | Correo entregado y acceso posterior al cambio                                      | `recovery.js`, registro SMTP, Brevo Entregado, acceso con MFA                           | Remoto observado; rechazo de contraseña antigua/nueva y enlace reutilizado confirmado por usuario                       |
| CDP-SE-01 / sesiones        | Renovación revocada se rechaza y su comprobación retira datos privados             | `scripts/test-platform-sessions.mjs` remoto; `session-check.js` y tres casos Playwright | Renovación verificada remota; retirada visual manual verificada con respuestas simuladas; sin medición de caducidad JWT |
| CDP-DS-01 / privacidad      | Memoria por defecto; continuidad de pestaña solo optativa; privados fuera de caché | tab-session.js, pruebas unitarias y de navegación, exclusión PWA                        | Opt-in de hasta treinta minutos con riesgo XSS documentado en CDP-PLAT-11; sin notas persistidas                        |
| CDP-IN-01 / integridad      | Reintento no duplica revisión; escritura antigua se rechaza                        | RPC, pruebas SQL concurrentes y API real                                                | Local y remoto para casos documentados; no existe cola offline                                                          |
| CDP-QA-01 / interacción     | Teclado y ausencia de desbordamiento a 320, 390 y 1440 px                          | Playwright de acceso, perfil y recuperación                                             | Local; no equivale a conformidad WCAG integral                                                                          |
| CDP-OP-01 / secretos        | Claves SMTP solo en proveedor; ningún secreto en Git                               | Entrada personal de clave y archivos locales ignorados                                  | Configurado; falta análisis completo de historial antes de publicación                                                  |
| CDP-OP-02 / resiliencia     | Restaurar cuentas y avance desde copia custodiada                                  | Ensayo PostgreSQL aislado y procedimiento en CDP-PLAT-06                                 | Local: nueve tablas, hashes, RLS y permisos comprobados; copia cifrada y restauración remota pendientes                |
| CDP-LC-01 / ciclo de cuenta | Eliminar con reautenticación y conservación definida                               | Cuarta migración, función de servidor y pruebas locales                                 | Desplegado en pruebas; borrado real y conservación aún pendientes                                                       |

## Riesgos y salida a producción

| ID   | Riesgo / pendiente                                                 | Tratamiento requerido                                                                                                                                                                 | Responsable |
| ---- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| R-01 | JWT anterior vigente y falta de detección inmediata entre pestañas | Comprobación manual y al recuperar foco, visibilidad o conexión; intervalo automático mínimo de un minuto. Medir caducidad y validar el retorno con sesiones reales antes de publicar | Propietario |
| R-02 | Abuso de acceso y correo                                           | Validar límites y protección del proveedor; la espera del cliente no es un control suficiente                                                                                         | Propietario |
| R-03 | Remitente Gmail reescrito por Brevo                                | Autenticar dominio propio y verificar entregabilidad sin contratar extras                                                                                                             | Propietario |
| R-04 | Pérdida de MFA o cuenta propietaria                                | Procedimiento protegido de recuperación, sin segundo administrador implícito                                                                                                          | Propietario |
| R-05 | Borrado, conservación y tratamiento externo incompletos            | Definir plazos, derechos, eliminación, proveedores y evaluación legal aplicable                                                                                                       | Propietario |
| R-06 | Pérdida o pausa del entorno gratuito                               | Copia protegida y restauración ensayada; documentar límites y continuidad                                                                                                             | Propietario |

Son pendientes abiertos, no riesgos aceptados. No se asigna una puntuación numérica
sin metodología y análisis acordados. El registro permanece cerrado hasta resolver
o aprobar expresamente el tratamiento de cada bloqueo de publicación. La aprobación
debe identificar responsable, fecha, alcance, evidencia y riesgo residual; no la
puede sustituir un build verde ni esta edición documental.

## Control de cambios

La revisión documental es independiente de la versión web de `package.json`.
Los cambios se revisan mediante diff de Git y commit cuando el propietario los
aprueba. No se inventan firmas, aprobaciones o fechas de pruebas. Una edición debe
actualizar simultáneamente contrato afectado, evidencia y esta matriz.

| Fecha      | Revisión | Cambio                                                               | Aprobación                            |
| ---------- | -------- | -------------------------------------------------------------------- | ------------------------------------- |
| 2026-11-05 | 1.0      | Organización del expediente, trazabilidad y criterios de publicación | Pendiente de revisión del propietario |
| 2026-12-05 | 1.5      | Restauración local ampliada y separación del respaldo remoto pendiente | Pendiente de revisión del propietario |
## Estado operativo: piloto alojado en pausa

Desde el 17/12/2026 el subdominio del piloto devuelve HTTP 503, incluido
`/acceso/`, sin servir el formulario ni los archivos del piloto. La web
principal sigue independiente. Las descripciones del piloto publicado que
siguen en este expediente son evidencia histórica, no acceso vigente.

- **Bloque 1, contención:** pausa del Worker verificada en Internet; Supabase,
  cuentas, datos y copias sin cambios. No equivale a revocar sesiones ni a
  bloquear el acceso directo a las API del proyecto de pruebas.
- **Bloque 2, producción aislada:** entorno independiente de pruebas,
  cerrado para registro público y acceso anónimo. La primera cuenta, creada
  mediante invitación administrativa, quedó confirmada. El propietario
  comprobó el inicio de sesión real con un código de Brevo en la pantalla
  local conectada al candidato. Criterio de acceso cumplido sin copiar cuentas.
  No implica que el aula esté publicada ni que se haya probado la recuperación
  de la cuenta propietaria.
- **Bloque 3, ciclo de datos:** retención, eliminación y recuperación en otro
  equipo. La [prueba de borrado](08-ciclo-de-cuenta.md) debe usar una cuenta
  desechable del candidato, con perfil y avance propios, y comprobar que no se
  afecta a una segunda cuenta. No usar la primera cuenta invitada. La
  [prueba de recuperación](06-operacion-segura.md) debe usar una copia cifrada
  portable, custodiar la clave por separado y verificar recuperación en otro
  equipo sin sobrescribir el origen. La copia DPAPI del piloto no cumple esa
  condición. Borrado y recuperación local con Auth verificados en el candidato;
  plazos aprobados y procedimiento de reaplicación documentado. Quedan
  pendientes la implementación y ensayo del registro de borrados, y la
  recuperación desde otro equipo.
- **Bloque 4, aceptación y lanzamiento:** dos cuentas, aislamiento del avance,
  revocación, alertas y reversión. Salida: autorización explícita de lanzamiento
  por invitación. Alcance inicial congelado: Programación básica, Excel y
  «Mi camino».

Worker `chiletedevpath-piloto`: versión de pausa
`23db09d3-1d46-46f1-a71f-a64c48719c49`; versión anterior
`eb8aa8be-ee0e-48ba-96e5-9266759a531a`. Volver a la versión anterior
reabre el piloto y requiere autorización. No desplegar esa versión como
producción.
