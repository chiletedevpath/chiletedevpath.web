# Métricas educativas

ID: CDP-PLAT-09. Revisión 1.0, propuesta para revisión del propietario.
Alcance: piloto con quinta migración aplicada remotamente. La API deniega métricas
al estudiante. Consulta del propietario pendiente; véase [CDP-PLAT-11](11-estado-de-entrega.md).

## Definiciones

| Indicador | Regla |
| --- | --- |
| Estudiantes confirmados | Cuenta con correo confirmado y estado interno, excluyendo al propietario |
| Activos / suspendidos | Estado administrativo, no actividad de estudio |
| Estudiantes con avance | Titulares distintos con al menos un registro de avance |
| Guardaron avance en 30 días | Titulares con un avance actualizado dentro de los 30 días anteriores a la consulta |
| Recorridos iniciados | Registros por estudiante, actividad y versión; incluye los terminados |
| Recorridos terminados | Registros cuyo estado es completed, no una evaluación superada |

Los totales incluyen estudiantes activos y suspendidos; no incluyen cuentas sin
correo confirmado ni la cuenta propietaria. Son una fotografía del estado actual,
no una serie histórica: al eliminar una cuenta sus registros dejan de contar.
No representan visitas, sesiones, tiempo dedicado, retención ni dominio educativo.
No se calcula una tasa de aprobación a partir de estos datos.

## Arquitectura y privacidad

`202611050005_owner_metrics.sql` agrega en servidor mediante
`owner_learning_metrics()`. No depende del límite de cien filas del directorio ni
descarga perfiles o avances individuales para calcular totales en el navegador.
Exige propietario activo con AAL2 en cada llamada. No concede acceso directo a
tablas privadas ni devuelve identificadores, correos o respuestas.

El resumen global es exclusivo del propietario. No hay desgloses por personas,
grupos pequeños, dispositivo o ubicación, ni publicación de estadísticas. Antes
de incorporar segmentación o compartir informes se deberán definir umbrales de
supresión y revisar su riesgo de reidentificación.

La interfaz consulta al abrir el panel, tras actualizar el listado o cambiar un
estado y mediante actualización manual. No hay sondeo periódico. La fecha procede
del servidor y se presenta en hora de Perú. La respuesta se valida: no se muestran
datos incoherentes ni ceros inventados ante error. Al salir se vacían; una respuesta
atrasada no los repone. Las visitas anónimas requieren otro sistema y no se mezclan.

## Evidencia y aceptación

Las pruebas SQL aisladas verifican permisos, totales, exclusión del propietario y
ventana temporal. Las pruebas de navegador usan respuestas simuladas para revisar
el contrato, error, limpieza y respuestas atrasadas. No prueban la API remota.

Para cerrar remotamente: aplicar solo la quinta migración al proyecto de pruebas,
consultar con propietario y MFA, comparar con una consulta administrativa de control
y comprobar denegación a un estudiante. No es necesario desplegar la cuarta
migración ni la función de eliminación para habilitar estas métricas.

No se añadieron rastreadores, cookies analíticas, servicios facturables ni envío
de datos a terceros adicionales. Quedan pendientes analítica de audiencia,
conservación y criterios para futuros desgloses.
