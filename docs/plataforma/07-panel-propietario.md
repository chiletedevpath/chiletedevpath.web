# Panel del propietario

| Control | Valor |
| --- | --- |
| Identificador | CDP-PLAT-07 |
| Revisión | 1.0, propuesta para revisión |
| Responsable | Propietario de Chilete DevPath |
| Alcance | Piloto local conectado a pruebas; migración aplicada |

## Operación

Tras verificar MFA y permiso remoto se consulta el listado de hasta 100 estudiantes
confirmados. No incluye al propietario. Se muestran nombre, correo y estado; no
contraseñas, factores MFA ni respuestas educativas. Este límite no es paginación:
antes de superar 100 cuentas se deberá incorporar búsqueda y paginación de servidor.

Suspender o reactivar exige seleccionar una cuenta, escribir un motivo de 10 a 300
caracteres y confirmar. No incluir datos sensibles en el motivo. Un fallo de red no
confirma el cambio: consultar el estado y el registro antes de reintentar.

## Controles ejecutables

La migración `202611050003_owner_management.sql` añade dos RPC y una tabla privada.
Cada RPC exige propietario activo y AAL2 en la base de datos. El cambio bloquea la
fila, compara el estado esperado y registra actor, destinatario, estados, motivo y
fecha en la misma transacción. Un estado desactualizado devuelve `40001`.

No permite suspender al propietario, administrar cuentas sin correo confirmado ni
editar o borrar el registro desde el cliente. Repetir el mismo estado no añade una
acción. La bitácora no tiene FK hacia usuarios para no desaparecer por cascada; su
conservación deberá definirse antes de publicar. No es un registro inalterable frente
al administrador de la base de datos.

La suspensión bloquea lecturas y escrituras protegidas por las políticas existentes,
incluso con un JWT todavía vigente. No cierra inmediatamente la sesión del proveedor
ni borra contenido ya cargado en otra pestaña. El panel se vacía al salir.

## Verificación y despliegue

`npm run platform:db:test` ejecuta las tres migraciones y pruebas de permisos,
conflictos, registro y suspensión en un PostgreSQL temporal sin volúmenes existentes.
Las pruebas de interfaz usan respuestas simuladas, no cuentas reales.

La migración tercera debe aplicarse una sola vez al proyecto de pruebas mediante
un procedimiento revisado. No volver a ejecutar las dos migraciones anteriores.
Antes de dar el hito por cerrado remotamente: verificar con propietario y MFA,
suspender una cuenta ficticia, confirmar bloqueo de sus datos, reactivarla y comprobar
las dos acciones. No usar cuentas ajenas ni abrir el registro público.

La tercera migración se aplicó al proyecto de pruebas y seis comprobaciones de
instalación resultaron verdaderas. El propietario confirmó la prueba del panel
remoto; es confirmación manual, no una nueva prueba automatizada observada.

Pendientes: política de conservación, paginación y revisión integral
de autorización. Este bloque no declara certificación ISO ni conformidad ASVS.
