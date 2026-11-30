# Catálogo educativo y contrato de progreso

## Alcance

El catálogo deriva rutas, módulos y acceso de `src/data/ruta.js`. No reemplaza el currículo de aprendizaje ni convierte carpetas o enlaces de GitHub en actividades ejecutables.

Cada actividad tiene ID estable, módulo, versión y destino. El catálogo incorpora entrada/proceso/salida, decisiones, Variables y los temas fuente de consola y tipos. Fundamentos, Variables, consola y tipos tienen persistencia habilitada en pruebas; ambos paquetes fuente están importados. Decisiones no guarda progreso. Las actividades autenticadas usan `/acceso/`, en desarrollo y en el piloto alojado, sin fabricar una página inglesa inexistente. Los paquetes fuente declaran contenido original solo en español. Las traducciones de metadatos conservan la misma identidad. La publicación y aceptación se registran en [18](18-salida-piloto.md).

## Acceso

Fundamentos y Pseudocódigo son públicos. En Excel, el acceso introductorio comprende entorno, presentación y fórmulas/referencias. Los demás módulos se clasifican para cuenta.

Esta clasificación no constituye autorización efectiva. El contenido estático y los repositorios públicos siguen siendo públicos. No se debe anunciar protección hasta disponer de entrega autenticada en servidor y retirar las copias públicas correspondientes.

## Progreso

El contrato identifica actividad y versión; admite únicamente sus checkpoints y los estados `in_progress` y `completed`. Completar requiere el último checkpoint y se registra como declaración del estudiante, no como evaluación certificada. Visitar una página no genera un registro completado.

La respuesta debe pertenecer al usuario autenticado, tener revisión positiva y fecha válida. Se conserva el RPC existente con control de concurrencia e identificador de reintento. Las notas y reflexiones no forman parte del registro enviado.

El validador del navegador detecta respuestas incoherentes; no sustituye RLS ni la validación del servidor. La migración vigente continúa siendo la autoridad de persistencia. Una prueba verifica su correspondencia con la actividad habilitada.

## Verificación y siguiente entrega

Ejecutar `npm run platform:unit:test`, `npm run data:check` y `npm run build` desde la raíz web. No se aplica ninguna migración remota en este hito.

Mi aprendizaje ya obtiene del catálogo los enlaces de rutas y experiencias publicadas. El botón de Fundamentos distingue inicio, continuación y repaso según la respuesta confirmada del servidor. Una lectura fallida bloquea la apertura hasta consultar el avance; no se interpreta como ausencia de progreso. Al continuar se informa el último checkpoint, sin reconstruir respuestas ni reflexiones. La consulta limita explícitamente el usuario además de las políticas RLS.

Variables ya tiene entrega autenticada y guardado confirmados en pruebas. El tema de consola tiene entrega autenticada, pero no progreso. Los registros 14 y 16 detallan las verificaciones y límites. No habilitar guardado en otras actividades hasta definir sus checkpoints y registrar la misma versión en servidor.
