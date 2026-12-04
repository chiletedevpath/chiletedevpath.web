# Hito 4: Proyectos

## Actualización del catálogo · 4 de diciembre de 2026

El catálogo incluye 14 proyectos en español e inglés: 11 entregas funcionales
dentro de su alcance académico y 3 en desarrollo (SIGECAP, Ruta Go
y Panadería Ashuquito). JequeTech está terminado, confirmado por su autor.
Sistema de Finanzas Personales se incorpora como segunda evidencia de Excel.
Los totales de portada y del explorador se calculan desde el catálogo.

La etiqueta discreta `En desarrollo` aparece en la lista y el detalle explica
la validación o implementación pendiente. `pendingLabel` es una decisión
editorial explícita: las mejoras futuras de una entrega funcional no significan
que esté sin terminar. No se deducen porcentajes de avance de estas etiquetas.
ComidaPerucha BD Backend refleja la validación integral con Docker documentada
en Academia.

JequeTech se clasifica como aplicación Full stack y aparece también en Backend
y Frontend. Su ficha resume el problema, solución y aprendizaje del informe final.
La imagen `jequetech-dashboard.webp` reproduce la figura 11 del informe entregado
por el autor (página PDF 53): panel principal con datos de demostración. Se conserva
la captura completa dentro de un marco 16:9 y se identifica como captura del informe; no se presenta
como una captura nueva de la versión final.

Los demás proyectos conservan sus ilustraciones. Finanzas usa una ilustración de hojas de
cálculo ya disponible, identificada como ilustración y no como captura real.
La sustitución por capturas requiere revisar datos personales y credenciales.


Estado: implementado y aprobado para cierre local.

## Alcance

Composicion inspirada en proyectos-v3: hero editorial, resumen calculado y
explorador maestro-detalle. No se replica el indice inferior del prototipo ni
se crean paginas adicionales de casos. Los datos siguen en projectCatalog.

Portadas horizontales 4:1 en escritorio y 3:1 en movil. Lista con altura limitada,
busqueda sin dependencia de tildes, filtros traducidos y seleccion por teclado.
No se agregan dependencias, material academico ni SVG.

## Verificacion

- Build de 28 paginas y git diff --check correctos.
- Navegador: busqueda gestion encuentra cuatro proyectos; vacio oculta el detalle.
- Flechas cambian seleccion y mantienen un solo panel visible.
- ES/EN y temas claro/oscuro comprobados; sin desbordamiento a 320, 768 y 1440 px.
- La portada visible carga correctamente y conserva proporcion 4:1 en escritorio.

Hito aprobado para commit local. Sin push hasta el cierre autorizado de la migracion.
La asociacion detallada de proyectos con competencias sigue fuera de este bloque.
