# Ciclo de cuenta y recuperación de MFA

ID: CDP-PLAT-08. Revisión 1.0, propuesta para revisión del propietario.
Alcance: función y cuarta migración desplegadas en el proyecto de pruebas. Borrado
real todavía no ensayado. Estado consolidado en [CDP-PLAT-11](11-estado-de-entrega.md).

## Eliminación del estudiante

El estudiante vuelve a entrar con contraseña y MFA si dispone de factor verificado,
escribe ELIMINAR y confirma. El servidor exige un método password en AMR de hasta
cinco minutos; renovar un token no sustituye esa reautenticación. Consulta factores
al proveedor y exige AAL2 y TOTP reciente cuando corresponde.

La función `delete-account` valida el bearer con Auth antes de leer claims y toma
la identidad de la sesión, nunca de un ID enviado por el cliente. Consulta la RPC
`can_delete_own_account` y utiliza la API administrativa exclusivamente en servidor.
La cuenta propietaria está excluida y su FK impide borrarla accidentalmente.
Un estudiante suspendido conserva la posibilidad de eliminar su propia cuenta.

No se acepta un origen distinto del local autorizado. No se registran tokens,
contraseñas ni cuerpos de petición. La clave administrativa procede del entorno de
la función, jamás de variables PUBLIC ni del navegador. La función se limita al
proyecto de pruebas. Sin configuración válida, deniega la operación.

La eliminación de Auth arrastra perfil, estado y avance por FK. Las acciones
administrativas no desaparecen por cascada. No promete eliminar copias, registros
del proveedor ni archivos de Storage: antes de habilitar cargas deben incorporarse
su inventario y tratamiento. Un fallo de respuesta no prueba que el borrado falló:
comprobar acceso antes de repetir. No hay reintento automático.

Pendientes de publicación: desplegar función y cuarta migración, límites de abuso,
prueba integral con cuenta desechable autorizada y política de conservación. Ninguna
cuenta existente debe borrarse para una prueba sin autorización específica.

## MFA perdido: procedimiento administrativo

No hay recuperación automática ni códigos propios de respaldo. Un correo de
recuperación de contraseña no autoriza retirar MFA.

1. Mantener suspendida cualquier operación sensible durante la solicitud. No
   retirar factores ni asignar privilegios por correo o nombre visible.
2. Si se conserva otro dispositivo autenticador, usarlo; no regenerar el factor.
3. Si no existe, el propietario revisa la solicitud por un canal previamente
   conocido. No solicitar contraseña, código TOTP, QR, documento de identidad ni
   secretos por chat. Registrar solicitud, evidencia mínima y decisión sin secretos.
4. Si no puede acreditarse titularidad suficientemente, no retirar MFA. Conservar
   la solicitud pendiente; conocer el correo no basta.
5. Solo con identidad verificada y aprobación específica, retirar el factor desde
   el proveedor, revocar sesiones, requerir contraseña nueva y volver a vincular
   MFA. El titular introduce sus credenciales y el factor personalmente.
6. Verificar acceso nuevo, rechazo de renovación anterior y ausencia de permisos
   adicionales. Cerrar el registro operativo con fecha, responsable y resultado.

Para el propietario único se necesita acceso protegido a la cuenta del proveedor.
Si también se perdió, utilizar su recuperación oficial; no crear otro administrador
ni modificar la asignación a ciegas. Custodiar previamente los mecanismos de
recuperación del proveedor fuera del repositorio. Este procedimiento requiere un
ensayo antes de producción; no se declara recuperación probada.

## Evidencia y conservación

### Candidato: borrado verificado

El ensayo remoto con dos cuentas ficticias obtuvo `PASS`: la llamada autenticada
a `delete-account` eliminó la cuenta A, su perfil y su avance. La cuenta B
conservó su perfil y su avance, comparados por SQL de solo lectura. La cuenta
personal no se usó. La cuenta B quedó como control; su limpieza es independiente.

### Plazos operativos aprobados por el propietario

| Datos | Plazo operativo aprobado |
| --- | --- |
| Cuenta, perfil y avance | Mientras se use el servicio. Tras 12 meses sin actividad, aviso con 30 días para conservar la cuenta antes de eliminarla. |
| Invitaciones no aceptadas | Código válido hasta 1 hora. Eliminar la cuenta pendiente a los 7 días si no se confirma. |
| Auditoría administrativa y registros de seguridad | 90 días como objetivo interno, con acceso restringido y sin códigos, credenciales ni contenido de estudio. Verificar por separado los plazos del proveedor. |
| Copias cifradas | Copia semanal y antes de cambios de esquema; rotación a 30 días. Custodiar la frase aparte y retirar copias vencidas. |

El borrado solicitado se aplica a la base activa al confirmar la operación.
Los datos que aún existan en una copia anterior desaparecen por rotación. Los
plazos están aprobados como política interna, pero las tareas automáticas, los
ajustes de los proveedores y la revisión legal no se dan por completados.

### Reaplicar borrados tras una restauración

El propietario custodia un registro cifrado y con acceso restringido, separado
de las copias de la base. Por cada operación se guarda solo el entorno de
origen, el UUID de la cuenta, el identificador de operación, el estado y las
fechas UTC. No se guardan correos, nombres, avances, claves ni tokens.
Conservar cada entrada mientras exista alguna copia recuperable que pueda
contener esa cuenta. El registro no debe quedar disponible en Git ni volver a
una versión anterior al restaurar una copia de la base.

1. Antes del borrado, registrar la operación como pendiente. Marcarla como
   confirmada solo tras comprobar que ya no existe la cuenta. Si la respuesta es
   ambigua, conciliar por UUID; no volver a borrar a ciegas ni perder la entrada.
2. Restaurar en un destino separado, con el acceso de estudiantes, el envío de
   correo y las integraciones externas deshabilitados. Verificar el proyecto de
   origen y leer el registro vigente, incluyendo las operaciones pendientes.
   Si falta cobertura para alguna fecha, detener la reapertura y conciliar.
3. Aplicar todos los borrados confirmados del origen que sigan en custodia.
   Buscar por UUID exacto, nunca por correo. Si no existe la cuenta, verificar
   igualmente que no queden perfil, avance o estado. Si existe, borrarla
   administrativamente **en el destino restaurado**, tras validar el destino y
   revisar el listado. No ejecutar contra la base de origen.
4. Confirmar por UUID que no quedan cuenta, perfil, avance ni estado, y
   verificar que los perfiles y avances no afectados siguen íntegros.
   Registrar recuentos, hora y resultado, sin datos personales en el informe.
   Solo reabrir tras resolver todas las discrepancias y autorizar el cambio.

El procedimiento está documentado; el registro duradero y su reaplicación
todavía deben implementarse y ensayarse antes de depender de ellos en producción.

Las pruebas de servidor simulan Auth; no prueban firmas ni un borrado remoto.
Las pruebas SQL usan PostgreSQL aislado y revierten el borrado de fixture.
El panel de suspensión/reactivación remoto fue confirmado por el propietario.
La tercera migración ya se aplicó y sus seis controles de instalación resultaron
verdaderos. Esa confirmación no valida la eliminación, que pertenece a este bloque.

La retención efectiva de los proveedores sigue pendiente de verificación. No se
declara cumplimiento legal, certificación ISO ni conformidad integral ASVS.
