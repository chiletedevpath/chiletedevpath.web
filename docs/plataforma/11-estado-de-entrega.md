# Estado de entrega de la plataforma

ID: CDP-PLAT-11. Revisión 1.0. Fecha: 2026-11-06.
Responsable: propietario de Chilete DevPath. Estado del expediente original:
pendiente de publicación en noviembre de 2026.

## Lectura vigente: 04/12/2026

El piloto restringido ya está alojado y el acceso superpuesto está publicado.
Programación básica incorpora quince temas y 212 archivos. Las versiones y las
pruebas vigentes están en [18 · Salida del piloto](18-salida-piloto.md).

Las tablas y decisiones siguientes son antecedentes de la fase local: no describen
la publicación actual ni autorizan repetir migraciones. Las pruebas aisladas de
restauración posteriores no sustituyen el ensayo operativo del entorno remoto.
Siguen pendientes Excel, otros módulos, progreso global y las evidencias operativas
para abrir cuentas al público. Consultar el índice vigente antes de ejecutar cambios.

## Resultado consolidado de la fase local

| Bloque | Resultado | Límite |
| --- | --- | --- |
| Acceso, MFA, perfil y avance | Implementados; pruebas locales y evidencias remotas previas | Registro público cerrado |
| Panel del propietario | Migración aplicada; prueba real confirmada por el propietario | Sin paginación más allá de cien cuentas |
| Métricas | Quinta migración aplicada; API remota deniega al estudiante | Consulta visual del propietario con datos reales pendiente |
| Eliminación | Cuarta migración y función delete-account desplegadas en pruebas | Borrado real no ensayado; ninguna cuenta eliminada |
| Continuidad | Opt-in de pestaña por máximo treinta minutos; navegación y salida verificadas con servidor simulado | No es una sesión persistente entre dispositivos ni un control de caducidad del proveedor |
| Recuperación MFA | Procedimiento documentado | No ensayado; no hay atajo automático |
| Restauración | Ensayo automatizado preparado | No ejecutado satisfactoriamente en esta revisión: Docker no respondió |
| Publicación | Build público conserva exclusión de cuentas | No autorizada ni realizada |

La comprobación remota de este bloque confirmó RPC de elegibilidad, denegación de
métricas al estudiante y HTTP 400 CONFIRMATION_REQUIRED desde la función desplegada
con confirmación deliberadamente incorrecta. Ese resultado prueba instalación y
rechazo seguro; no prueba el borrado integral. No se tocaron otras cuentas o proyectos.

## Decisión de sesión

Sin marcar la opción, los tokens permanecen en memoria. Al marcarla, se conserva
temporalmente la sesión en sessionStorage del origen local, con un vencimiento
absoluto de treinta minutos que no se extiende al renovar tokens. Al volver al
acceso se renueva y valida con Auth antes de consultar datos. El SDK utiliza un
canal distinto por documento para no compartir sesiones mediante BroadcastChannel.
Salir retira el almacenamiento propio y los datos privados.

Esto cambia la decisión anterior de no persistir ningún token: es optativo y se
explica antes del acceso. sessionStorage es accesible a JavaScript del mismo origen;
no protege contra XSS, extensiones o un equipo comprometido. Restaurar pestañas o
duplicarlas puede copiar su almacenamiento según el navegador. No se recomienda
la opción en equipos compartidos. No se guardan contraseñas, notas o reflexiones.
La caducidad local no sustituye revocación remota ni MFA.

## Verificación reproducible

Desde la raíz del repositorio:

```powershell
npm run platform:delivery:check
```

Ejecuta formato, tamaño de módulos, datos, tipos, pruebas unitarias, SQL aislado,
pruebas públicas y privadas y PWA. No despliega ni conecta por sí mismo a Supabase.
Si Docker falta o una prueba falla, devuelve NO APTO. No convierte pendientes en
aprobados ni sustituye aceptación del propietario.

```powershell
npm run platform:remote:check
```

Usa únicamente las cuentas ficticias ya acordadas y configuración local ignorada.
Comprueba permisos y rechazo de confirmación incorrecta; no solicita eliminación.
No imprimir archivos de credenciales. No usar el informe como evidencia de un
borrado real o de autorización administrativa con MFA.

## Pendientes históricos para publicar cuentas

1. Borrado integral con cuenta desechable, sin usar ninguna cuenta existente.
2. Ensayo de recuperación de MFA y respaldo/restauración del entorno real con
   custodia y tiempos de recuperación definidos.
3. Verificación de límites contra abuso, remitente autenticado y conservación de
   datos, registros y copias; aprobación de la política de privacidad de cuentas.
4. El alojamiento y los orígenes del piloto se completaron después de esta fase.
   El registro 18 documenta la publicación y sus límites; no repetir este requisito
   como si el piloto todavía estuviera limitado al origen local.

Estos pendientes se cierran por bloque, no repitiendo pruebas ya aprobadas sin
un cambio concreto. La prueba de borrado queda aplazada para no exigir nuevas
intervenciones del propietario en este momento. No se afirma que la plataforma
esté lista para registro público. No se hicieron commit, push ni despliegue web.
