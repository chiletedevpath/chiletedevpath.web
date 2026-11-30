# Interfaces locales de cuentas

## Registro histórico

Las maquetas descritas en este documento fueron sustituidas por el panel real y
retiradas del código en la limpieza del 30/11/2026. `/acceso/diseno/` y
`/acceso/vista/*` ya no son rutas vigentes, tampoco durante desarrollo. Se
conservan estas decisiones como antecedente; para el estado actual consultar
[Salida del piloto](18-salida-piloto.md). Las pruebas de sesión, perfil y
administración del panel real permanecen en `tests/platform/`.

Revisión: 28/11/2026. Diseño separado del acceso real. Sin publicación del registro.

| Pantalla | Dirección local |
| --- | --- |
| Iniciar sesión / continuar sin cuenta | `/acceso/` |
| Registro real restringido al proyecto de pruebas | `/acceso/?modo=registro` |
| Retorno real de confirmación | `/acceso/confirmacion/` |
| Maqueta de acceso aprobada, sin llamadas de autenticación | `/acceso/diseno/` |
| Espacio del estudiante | `/acceso/vista/estudiante/` |
| Espacio del propietario | `/acceso/vista/propietario/` |

El acceso existente conserva su conexión a `chiletedevpath-pruebas`. Su formulario
de registro valida los campos y llama a Supabase Auth. El alta está condicionada
por la lista privada de correos y requiere confirmación. Una respuesta aceptada
no demuestra por sí sola que el correo se haya entregado. El 28/11/2026 se verificó
un alta real: cuenta creada, `confirmation_sent_at`, `email_confirmed_at` y
`last_sign_in_at` presentes. El propietario confirmó el ingreso y mostró su
espacio personal con sesión vigente. Registro, confirmación y acceso quedan
verificados en pruebas; esto no habilita registro público ni acredita producción.
Las pruebas simuladas no sustituyen esta evidencia.

Solo `/acceso/diseno/` simula los formularios sin crear usuarios ni enviar correos.

## Composición aprobada conectada

El 28/11/2026 se integró la composición del acceso aprobada en `/acceso/`:
imagen y orientación a la izquierda, formularios a la derecha y acceso como
visitante visible. En móvil se apilan sin cambiar los contratos de autenticación.
Se conservaron los IDs de login, registro, MFA, sesión y espacio personal.
La recuperación enlaza a su flujo real; mostrar contraseña no envía el formulario.
Cambiar de pestaña limpia las contraseñas y vuelve a ocultarlas.

No se modificaron Supabase, permisos ni el guardado de avance en esta integración.
La maqueta permanece separada como referencia. El acceso sigue limitado a desarrollo;
el diseño conectado no habilita por sí mismo el registro ni el acceso en producción.

Los espacios de estudiante y propietario son interfaces navegables separadas del
acceso real. Perfil, búsqueda y suspensión funcionan solo en memoria con datos
de ejemplo. Elegir Ver administración no concede permisos ni consulta datos reales.
Todas las pantallas permiten revisar escritorio, móvil y ambos temas. No se cargan
nuevos paquetes ni se generan imágenes; se reutilizan materiales locales.

Estas rutas no se generan en producción, sitemap ni precache. Primero se aprueba
su diseño y después se conectan los formularios y paneles reales. No se reabrieron
altas ni se modificó configuración de autenticación en este trabajo.

## Integración del diseño con el acceso existente

El acceso real en `/acceso/` utiliza ahora el mismo lenguaje visual de las vistas
aprobadas: navegación lateral, saludo del perfil, práctica ilustrada, perfil,
seguridad y administración. Las secciones mantienen sus IDs y contratos; no se
copiaron las cifras ni las identidades de ejemplo al espacio autenticado.

Nombre, avance, métricas y gestión usan los servicios existentes del proyecto de
pruebas. Los errores siguen mostrándose como errores y la administración continúa
condicionada al permiso remoto con MFA. La navegación muestra una sección cada vez
y enfoca su encabezado sin recargar ni convertir el espacio en una página interminable.
La práctica conserva el guardado y la limpieza de datos al cerrar sesión.

El registro real no debe confundirse con la maqueta aprobada. Las rutas `/acceso/vista/`
se conservan como referencia visual identificada con datos de ejemplo, no como
otro sistema de cuentas. No hubo migraciones, cambios remotos ni despliegue en esta
integración. Las pruebas de navegador usan respuestas simuladas.
