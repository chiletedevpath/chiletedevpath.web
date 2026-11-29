# Integración del espacio de aprendizaje

ID: CDP-PLAT-10. Revisión 1.0, propuesta para revisión del propietario.
Alcance: integración local; sin autorización de publicación.

## Flujo

Inicio o cualquier página con cabecera permite entrar mediante Mi aprendizaje
durante desarrollo. La navegación inglesa identifica explícitamente que el piloto
de cuentas está en español; no se simula una traducción privada completa.

La práctica pública de entrada, proceso y salida conserva su uso sin cuenta y
añade un enlace local al acceso con contexto de Fundamentos. Solo se reconoce la
actividad prevista; no se aceptan destinos de retorno ni redirecciones arbitrarias.
No se transfieren notas, reflexiones, tokens o correos en parámetros.

Tras autenticarse, el espacio reúne aprendizaje, perfil y gestión del propietario.
La navegación interna enfoca cada sección sin recargar ni perder la sesión.
Gestión solo se ofrece después de confirmación del permiso remoto con MFA; sus
operaciones siguen comprobando permisos en la base de datos.

Volver a mi espacio oculta la práctica sin reiniciarla. Abrirla de nuevo conserva
los campos en memoria durante esa sesión. Guardar confirma el avance en Supabase;
no guarda los campos ni la reflexión. El punto guardado se consulta al volver a
iniciar sesión, pero no reconstruye respuestas anteriores.

## Límites deliberados

La sesión permanece en memoria por defecto. Se añadió continuidad optativa de
pestaña por treinta minutos; su decisión y riesgos están en
[CDP-PLAT-11](11-estado-de-entrega.md). Sin marcarla, salir o recargar exige acceso.
No se utiliza localStorage ni se afirma una sesión entre dispositivos.

Los enlaces y rutas de cuentas se excluyen del build público, sitemap y precache.
Se conservan la web pública y el registro cerrado. Esta integración no despliega
las migraciones cuarta y quinta ni la función de eliminación. Las métricas reales
requieren aplicar la quinta migración; no se muestra contenido ficticio al fallar.

## Aceptación

Pruebas de navegador verifican entrada desde ES/EN, contexto permitido, navegación
por foco, conservación temporal al volver, guardado con respuesta simulada y
ausencia de enlaces privados en producción. No sustituyen una validación integral
con proveedores reales ni autorizan publicar cuentas.

Pendientes de entrega: métricas remotas, despliegue y prueba autorizada de eliminación,
ensayo de recuperación de MFA, conservación, abuso, copias/restauración y revisión
de privacidad. La matriz de publicación del expediente sigue vigente.
