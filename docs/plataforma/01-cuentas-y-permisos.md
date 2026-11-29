# Cuentas, permisos y avance

ID: CDP-PLAT-01 · Revisión documental: 1.0 · Responsable: propietario.
Estado documental: propuesta para revisión. [Control y trazabilidad](README.md).

Fecha: 05/11/2026. Estado: piloto local conectado a Supabase de pruebas;
sin autenticación publicada ni registro público abierto.

Este documento define la incorporación de estudiantes a Chilete DevPath.
Ya existen esquema de cuentas, propietario único, MFA, perfil personal y avance
de Fundamentos. El propietario comprobó acceso, guardado y recuperación reales.
El aislamiento con dos estudiantes pasó en PostgreSQL, en interfaz simulada y
con dos sesiones reales contra la API de Supabase del proyecto de pruebas.
La matriz siguiente incluye capacidades previstas, no todas implementadas.

Implementado en el piloto: acceso y salida, nombre visible propio, consulta y
guardado del recorrido de Fundamentos y recuperación de contraseña, con entrega
real y acceso posterior observados. Pendiente: altas públicas y su correo,
eliminación desde la aplicación, inscripciones, intentos evaluados, suspensión
desde un panel y métricas. No se anuncian estas últimas como disponibles.

## Quién entra

- Visitante: consulta contenido y practica sin cuenta.
- Estudiante: tiene cuenta verificada y conserva su propio avance.
- Propietario: Adrián Pisco, único administrador. También puede estudiar.

Visitante significa ausencia de sesión, no un rol almacenado. El registro público
siempre crea estudiantes. No habrá selector de rol ni invitaciones administrativas.

## Permisos

| Acción | Visitante | Estudiante | Propietario |
| --- | --- | --- | --- |
| Consultar contenido y prácticas públicas | Sí | Sí | Sí |
| Gestionar perfil | No | Solo el propio | Solo el propio |
| Guardar inscripciones, avance e intentos | No | Solo los propios | Solo los propios |
| Consultar audiencia y métricas educativas | No | No | Agregadas |
| Consultar cuentas | No | No | ID, nombre, correo verificado, fecha y estado |
| Suspender o reactivar estudiantes | No | No | Sí, con motivo y registro de la acción |
| Modificar avance de otro estudiante | No | No | No en la primera versión |
| Leer reflexiones ajenas | No | No | No; inicialmente no se almacenan |
| Asignar propietario desde la aplicación | No | No | No |
| Consultar contraseñas o tokens | Nunca | Nunca | Nunca en el panel |

Administrar estudiantes no concede acceso automático a sus respuestas.
El propietario sí controla la infraestructura: también deben protegerse las
cuentas del proveedor. No se promete confidencialidad absoluta frente a quien
administra físicamente la base de datos.

## Propietario único

El permiso se vincula al ID inmutable de una cuenta de autenticación, no a su
correo, nombre, dominio ni datos enviados por el navegador.

La asignación inicial será una operación administrativa protegida, fuera del
registro público. Una restricción debe impedir un segundo propietario. Ninguna
cuenta de aplicación podrá escribir esa asignación. Si no está configurada, el
panel deniega acceso: el primer estudiante registrado no recibe privilegios.

El propietario debe verificar su correo y activar MFA. Cada solicitud
administrativa comprobará identidad, estado de cuenta y nivel de autenticación
en servidor. Ocultar el botón del panel no protege el acceso.

El propietario no podrá suspenderse ni eliminarse desde la gestión de estudiantes.
La recuperación o transferencia se realizará mediante un procedimiento separado:
verificar identidad, sustituir la asignación, revocar sesiones y registrar la
acción. Los códigos de recuperación nunca entrarán en el repositorio.

## Datos mínimos

| Entidad | Contenido | Acceso |
| --- | --- | --- |
| Autenticación | ID, correo, verificación, factores y sesiones | Proveedor de autenticación |
| Perfil | ID de cuenta, nombre visible, fecha | Titular; listado administrativo limitado |
| Propietario | ID de cuenta y fecha de asignación | Configuración protegida |
| Inscripción | Titular, ID estable de ruta, fecha, estado | Titular |
| Actividad | ID estable, módulo, versión, tipo de comprobación | Catálogo público, sin escritura de estudiantes |
| Avance | Titular, actividad y versión, estado y fechas | Titular |
| Intento | ID, titular, actividad y versión, resultado comprobado, fecha | Titular; métricas administrativas agregadas |
| Acción administrativa | Actor, acción, cuenta afectada, motivo, fecha, ID de solicitud | Propietario; sin edición desde el cliente |

El correo no se duplica en las demás tablas. No se solicitan DNI, teléfono,
fecha de nacimiento ni ubicación precisa para estudiar. El perfil no admite
campos de rol, privilegios o propietario editables.

## Avance verificable

- Sin comenzar: no existe avance para esa versión de la actividad.
- En curso: comenzó la práctica y guardó un punto de continuación.
- Recorrido terminado: completó los pasos previstos.
- Verificación superada: existe una comprobación válida en servidor.

Las simulaciones actuales permiten registrar recorrido terminado, no dominio.
Una reflexión de veinte caracteres o abrir una página no aprueba un tema.
Inicialmente las reflexiones siguen sin almacenarse.

Debe existir un único avance por titular, actividad y versión. El servidor toma
el titular de la sesión, nunca del cuerpo de la solicitud. No acepta una nota
aprobada o una fecha de servidor declaradas por el cliente. La sincronización
usa identificadores idempotentes para evitar duplicados al reenviar.

Requisito previsto, aún sin cola offline implementada: el avance offline deberá
figurar como pendiente hasta confirmación del servidor. Al
salir se retiran los datos privados del dispositivo y se separan las colas de
sincronización por cuenta. Otro estudiante no hereda avances en un equipo compartido.

## Métricas separadas

- Audiencia: visitas, procedencia, dispositivos y rendimiento, agregados.
- Estudiantes: cuentas verificadas y actividad reciente.
- Aprendizaje: inicios, recorridos terminados y comprobaciones por actividad y versión.

Nombre, correo, ID de cuenta y respuestas no se envían a analítica de audiencia
ni se incluyen en URLs. No se registran pulsaciones ni cada clic. Una pestaña
abierta no equivale a tiempo de estudio.

Los informes educativos se agregan en servidor: no descargan todos los datos
privados al navegador del propietario. Los desgloses de grupos pequeños deben
evitar identificar personas.

## Protección obligatoria

1. Denegar por defecto y comprobar permisos en cada operación privada.
2. Verificar la sesión en servidor; no confiar en localStorage ni roles del cliente.
3. Aplicar aislamiento por titular también en la base de datos.
4. Mantener credenciales de servicio fuera del frontend.
5. Limitar intentos de acceso, recuperación y operaciones sensibles.
6. No registrar contraseñas, tokens ni cuerpos completos con datos personales.
7. Excluir autenticación, APIs y respuestas privadas de la caché pública del service worker.
8. Bloquear operaciones privadas de cuentas suspendidas aunque su token no haya expirado.
9. Exigir reautenticación para cambios de credenciales y eliminación.

El service worker actual es para contenido público. Su política debe revisarse
antes de conectar cuentas: borrar datos al salir no sustituye excluirlos del caché.

## Eliminación y conservación

El estudiante podrá solicitar eliminación con reautenticación. Debe revocar
sesiones y eliminar perfil, inscripciones, avance e intentos activos. La salida
normal de la cuenta no elimina el avance remoto.

Antes de abrir el registro se fijarán los plazos de logs, acciones administrativas
y copias de seguridad según el proveedor. No se promete borrado instantáneo de
backups ni se conservan datos indefinidamente por defecto.

## Orden de implementación

1. Elegir autenticación y base de datos para pruebas. Verificar límites gratuitos,
   correo de verificación, MFA, recuperación y copias de seguridad antes de contratar.
2. Crear esquema, restricciones y permisos mediante migraciones versionadas.
3. Asignar la cuenta propietaria mediante operación protegida y activar MFA.
4. Implementar registro, verificación, acceso, salida y recuperación de estudiantes.
5. Guardar avance de una sola actividad: Fundamentos.
6. Incorporar vista personal y probar con dos estudiantes distintos.
7. Incorporar listado administrativo mínimo y métricas agregadas.
8. Validar privacidad, eliminación y caché antes de producción.

No se cambia el diseño aprobado ni se prepara Play Store en este hito.
Supabase se eligió para preparar el piloto local. La primera migración de cuentas
y sus pruebas SQL están descritas en [Entorno y autenticación](02-entorno-y-autenticacion.md).
El proyecto remoto `chiletedevpath-pruebas` ya está creado en Free y tiene el
registro público cerrado. La migración inicial ya está aplicada y comprobada en SQL;
la autenticación real del propietario y la conexión local con la web ya se
comprobaron. El detalle actualizado está en [Acceso local](03-acceso-local.md) y
[Avance de Fundamentos](04-avance-fundamentos.md).

## Plan de aceptación

La tabla define resultados exigidos, no resultados ya obtenidos. El estado y la
evidencia por control están en la matriz del [expediente](README.md).

| Prueba | Resultado exigido |
| --- | --- |
| Visitante solicita datos privados | Denegado |
| A lee, modifica o borra datos de B con IDs manipulados | Denegado en API y base de datos |
| Estudiante cambia campos de perfil o manda un rol | No obtiene privilegios |
| Sesión o token manipulados | Denegado |
| Primera cuenta pública registrada | Estudiante, no propietario |
| Asignación de un segundo propietario | Restricción lo impide |
| Propietario sin MFA suficiente | Sin acceso administrativo |
| Propietario solicita respuestas privadas de estudiantes | Denegado por la aplicación |
| Cliente declara una verificación aprobada | No se acepta sin comprobación real |
| Se reenvía una sincronización | Sin duplicados |
| Cuenta suspendida reutiliza sesión anterior | Operaciones privadas denegadas |
| A sale y B entra en el mismo dispositivo | Sin datos ni avance heredados |
| Navegación offline tras salir | No revela respuestas o perfiles privados |
| Eliminación de cuenta | Acceso revocado y datos eliminados según política |

Estos casos no se declaran aprobados hasta probarlos con la implementación real.
