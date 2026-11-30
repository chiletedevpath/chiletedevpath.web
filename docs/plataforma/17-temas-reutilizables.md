# Temas reutilizables

## Verificación remota posterior

Continuación y enlaces locales del segundo tema incorporados después de la verificación. Se generan desde el registro de temas, sin duplicar el visor. La web de producción mantiene sus enlaces; falta la revisión visual del propietario. La siguiente prioridad es la [salida del piloto alojado](18-salida-piloto.md), no la importación masiva del currículo.

El propietario confirmó la importación del segundo tema. Las comprobaciones `check-console-remote.mjs --topic=programming-types` y `check-console-progress-remote.mjs --topic=programming-types` verificaron 13 rutas, tamaños y hashes, denegación anónima y no-store, además del guardado y recuperación tras nueva autenticación con la cuenta ficticia A. No se modificó el avance personal del propietario ni se marcó una actividad como terminada.

El catálogo ya no muestra importación pendiente para este tema. `registerProgress` conserva la composición del paquete original independientemente de ese estado visual: regenerar no autoriza repetir una importación ya aplicada. Los apartados siguientes describen la preparación original; el pendiente remoto del cierre queda actualizado por esta evidencia. Falta revisión visual del propietario e integración del segundo tema en continuación y enlaces locales.

## Alcance

Refactorización local del importador y visor. No aplica migraciones ni importa materiales en Supabase remoto. El tema `programming-console` conserva su identidad, versión, enlace y registros. El segundo tema `programming-types` contiene 13 archivos revisados: guía, ejemplos, prácticas y soluciones Java/Scala, y un reto JavaScript en Markdown. Los textos son originales en español; traducir el título no implica traducir los materiales.

## Contratos

`src/data/source-topics.js` registra carpeta fuente, ID, versión, número de archivos, traducciones de título, formato y checkpoints. El catálogo lo incorpora sin duplicar datos. `prepared: true` identifica un tema pendiente de habilitación remota; no acredita despliegue ni constituye un permiso de seguridad.

El componente de tema se instancia desde ese registro. El mismo script crea un visor y un gestor de progreso independientes por instancia. El primer tema conserva su continuación actual; el segundo no se añade automáticamente al resumen de continuación. Los eventos, filtros, solicitudes pendientes, descargas y estados no deben pasar de una instancia a otra.

`material-contract.js` valida rutas relativas de materiales y vincula extensión a lenguaje. Admite guía README, Java, Scala, JavaScript y TypeScript, y separa ejemplos, prácticas, soluciones y retos. Rechaza rutas externas, traversal y extensiones no declaradas. Markdown se presenta como texto, nunca como HTML sin sanitizar.

## Preparación e importación

Desde la raíz web:

```sh
node scripts/prepare-learning-topic.mjs programming-types
node scripts/prepare-learning-topic.mjs programming-types --check
node scripts/test-platform-db.mjs --topic=programming-types
```

El primer comando genera `.local-content/programming-types-import.sql` y su manifiesto. El segundo compara hashes y tamaños contra el currículo local. El tercero ejecuta el paquete en PostgreSQL desechable, después de instalar y probar las migraciones; nunca utiliza Supabase remoto. Los artefactos permanecen ignorados por Git y fuera de public.

La importación del tema nuevo registra cuerpo y contrato de progreso en una transacción. Los duplicados fallan; no se sobrescriben versiones existentes. El comando antiguo `prepare-console-topic.mjs` conserva los nombres locales históricos y no vuelve a insertar el contrato de progreso ya migrado del primer tema.

Antes de importar en pruebas: revisar el SQL generado y confirmar proyecto de destino. Después: verificar integridad remota, permiso de cuenta activa y guardado de la actividad correspondiente. No repetir el paquete si ya existe. No modificar función remota ni repositorios públicos para esta preparación.

## Límites y siguiente entrega

Se reutilizan el RPC y RLS existentes. El cierre del segundo tema exige importación y validación remotas, aún pendientes. No se han sustituido sus enlaces públicos, marcado como completado ningún avance real ni añadido evaluación automática. La prueba local del segundo visor usa un proveedor simulado para verificar formatos, filtros, aislamiento y guardado por ID.
