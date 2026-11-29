# Primer tema: entorno y entrada/salida

## Continuación local

El resumen de Mi aprendizaje consulta el progreso del tema al activar la sesión y muestra Continuar tema o Repasar tema solo con un registro válido. El botón vuelve a solicitar los materiales autenticados, sin restaurar respuestas. Al salir o invalidar la sesión se oculta el resumen y se limpia el visor. No requiere una migración adicional. La revisión visual del propietario permanece pendiente; las pruebas de navegador usan datos ficticios.

## Preparación

Fuente: aprendizaje/02-programacion-basica/01-entorno-y-entrada-salida. Se revisaron diez archivos: README, cuatro ejemplos, tres prácticas y dos soluciones. No se modifican los originales. El paquete conserva bytes de texto, nombres, lenguaje y separación de tipos. El contenido sigue en español; no se presenta una traducción inexistente.

Ejecutar desde la raíz web:

```sh
node scripts/prepare-console-topic.mjs
node scripts/prepare-console-topic.mjs --check
```

La preparación genera `.local-content/console-import.sql` y `console-manifest.json`. Ambos permanecen fuera de Git y de public. Los hashes SHA-256 y tamaños permiten detectar cambios posteriores en la fuente. No se suben archivos automáticamente. El generador exige el conjunto revisado de diez archivos y rechaza enlaces simbólicos, formatos inesperados y textos mayores de 100 KB.

## Importación verificada en pruebas

El propietario confirmó la importación. La comprobación remota verificó los diez archivos contra el manifiesto local (ruta, bytes y SHA-256), la denegación anónima y no-store. Se incorporó un visor autenticado con texto seguro, hashes comprobados antes de mostrar el paquete y limpieza al salir validada en navegador con proveedor simulado. No se ha confirmado todavía con el propietario la revisión visual del tema completo.

Revisar el SQL generado y ejecutarlo una sola vez en chiletedevpath-pruebas. Se registra `programming-console`, versión 1, idioma es, en learning_content, con formato source-bundle-v1. No requiere modificar la función remota: esta ya entrega actividades por ID y aplica RLS. Una ejecución duplicada falla; no sobreescribe materiales silenciosamente.

Se reutiliza JSONB para este paquete de texto pequeño. No es el mecanismo definido para libros, binarios o archivos grandes. El manifiesto no acredita licencias ni autoría: la trazabilidad se conserva desde el currículo y debe revisarse antes de distribución pública.

## Cierre pendiente

El visor incorpora filtros por lenguaje y tipo de material y descarga individual de los bytes verificados. Los nombres se limitan a los archivos admitidos y se descarta la ruta al descargar. Los enlaces Blob son temporales y se revocan; no son enlaces públicos al servidor. Los archivos ya descargados no se pueden revocar al cerrar sesión. La prueba local de navegador comprueba filtrado, nombre de descarga y limpieza.

Preparado localmente el 29/11/2026: guardado iniciado/terminado del tema mediante el contrato compartido de progreso y la migración `202611290001_console_progress.sql`. No se ha aplicado remotamente. Los controles aparecen después de verificar los materiales. La lectura no guarda automáticamente y terminar es una declaración del estudiante, no una evaluación. Falta comprobar guardado y recuperación remotos tras aplicar esa migración.

El propietario confirmó aplicación de la migración el 29/11/2026. `scripts/check-console-progress-remote.mjs` confirmó guardado y recuperación tras nueva autenticación con la cuenta ficticia A, conservando el estado previo sin marcarlo como terminado. Esta evidencia actualiza el pendiente remoto del párrafo anterior; no equivale a una prueba visual del propietario ni a publicación.

También queda pendiente comprobar remotamente la suspensión para este paquete específico y revisar el visor con el propietario. Solo después sustituir enlaces de ese tema en pruebas. El contenido original sigue públicamente accesible mientras GitHub sea público; no anunciar exclusividad ni protección integral.

El 29/11/2026 se sustituyeron los enlaces del primer tema exclusivamente bajo `import.meta.env.DEV`, en ambas páginas de idioma. Ahora llevan a `/acceso/?actividad=programming-console#console-topic`, con contexto de tema antes de autenticarse. No se descarga contenido automáticamente. Las rutas de producción y los demás temas mantienen sus enlaces anteriores. Se verificó este límite con prueba de navegador local y comprobación del build público. La suspensión del paquete usa la política ya comprobada con Variables; no se considera una verificación remota específica repetida.
