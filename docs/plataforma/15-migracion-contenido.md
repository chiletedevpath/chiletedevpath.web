# Migración de materiales a entrega autenticada

## Estado

Bloque 2 en curso. Inventario local realizado el 28 de noviembre de 2026. Se importó el primer tema completo de Programación básica en pruebas y se verificaron sus diez archivos remotamente; el registro 16 detalla el alcance. No se han retirado enlaces ni cambiado repositorios a privados. Variables y ese tema tienen entrega autenticada; el resto del currículo aún no.

## Inventario reproducible

Desde la raíz web: `node scripts/inventory-learning-content.mjs`. La opción `--json` muestra rutas relativas y tamaños, sin leer ni copiar el contenido. La fuente es el repositorio hermano aprendizaje. Se excluyen enlaces simbólicos, carpetas ocultas y salidas de compilación habituales. El resultado es un inventario, no una autorización para publicar: todavía requiere revisión de privacidad, licencias y formatos.

Programación básica reúne 217 archivos en 15 temas. La página pública enlaza conceptos, ejemplos, prácticas y soluciones directamente a GitHub. Excel enlaza los libros completos. No basta con ocultar botones ni pedir login antes de redirigir a un archivo público.

Frontend y Publicación/producción no tienen una fuente de GitHub resoluble en los datos actuales de la web. Deben reconciliarse con el currículo antes de declararlos migrados.

## Contrato de entrega

- Mantener públicos Fundamentos, Pseudocódigo y los tres primeros módulos de Excel, hasta fórmulas y referencias inclusive.
- Conservar públicamente objetivos, requisitos e índice de los módulos restringidos; entregar el cuerpo y los archivos solo tras autorización.
- Texto didáctico: reutilizar la entrega autenticada existente con versiones por actividad. No importar Markdown como HTML sin sanitización.
- Archivos fuente y libros: preparar almacenamiento privado con autorización de cuenta activa. Preferir descarga con bearer y sin caché; no enlaces permanentes públicos. Evitar URLs firmadas duraderas que sobrevivan a una suspensión.
- Separar ejercicio, práctica y solución. No insertar soluciones restringidas en el HTML, JavaScript, buscador estático ni precache.
- No ejecutar Java, Scala ni archivos descargados en el servidor como parte de esta migración.

## Secuencia de ejecución

1. Programación básica: revisar los 217 archivos, asignar identificadores de material y preservar su tema, lenguaje, tipo y procedencia. Resolver privacidad y licencias antes de importar.
2. Preparar almacenamiento privado y catálogo de materiales. Verificar lectura con estudiante activo y denegación anónima/suspendida, incluyendo descarga directa.
3. Importar el primer tema completo en pruebas; comparar número de archivos, tamaño y hash contra la fuente. Verificar ejemplos, prácticas y soluciones desde Mi aprendizaje.
4. Sustituir los enlaces de ese tema únicamente en el entorno de pruebas. Mantener un manifiesto de reversión; no retirar la fuente antes de comprobar todos los consumidores.
5. Repetir para los restantes temas de Programación básica; después POO, estructuras, algoritmos, bases de datos, web, patrones, backend y Excel restringido.
6. Antes de hacer privado aprendizaje, preservar expresamente la distribución pública de sus módulos introductorios y localizar enlaces en academia, recursos, proyectos, README y traducciones. La privacidad es del repositorio completo, no de carpetas individuales.
7. Autorizar por separado el cambio de visibilidad y el despliegue público. Comprobar enlaces antiguos, PWA, índices y copias históricas: privatizar no revoca clones o descargas previas.

## Criterios de cierre

El bloque no está cerrado hasta entregar todos los materiales restringidos por autorización real, retirar las copias públicas controladas, mantener accesible la introducción pública y verificar ambos idiomas y las descargas. Una compilación correcta o un cambio de etiquetas no demuestra protección.
