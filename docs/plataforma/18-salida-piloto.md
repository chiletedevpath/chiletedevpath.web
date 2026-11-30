# Salida del piloto alojado

## Alcance congelado

La siguiente entrega prioriza publicar un piloto para invitados, no importar todo el currículo. Incluye acceso, recuperación, perfil, avance existente y dos temas de Programación básica. No incluye registro abierto, evaluación automática, aplicación móvil ni protección integral del repositorio de aprendizaje. La web pública existente no debe interrumpirse.

## Bloqueos de publicación

1. Seleccionar URL de preproducción y separación de datos. No anunciar como producción un frontend público que use cuentas y datos de pruebas sin una decisión explícita de aislamiento y operación.
2. Sustituir la exclusión DEV de las páginas de acceso por configuración explícita de despliegue del piloto, manteniendo fuera las maquetas y herramientas internas.
3. Separar configuración por entorno: host permitido en acceso, origen CORS, destino Supabase, confirmación y recuperación de correo. Evitar comodines de origen y retornos.
4. Verificar desde la URL alojada los flujos acordados, caché privada, cierre, denegación y restauración; distinguir evidencias locales y remotas. Documentar reversión.
5. Revisar privacidad, texto de alcance, monitorización básica y procedimiento del propietario. Autorizar por separado push y despliegue. No abrir altas ni hacer privado GitHub como efecto secundario.

## Criterio de entrega visible

Una URL HTTPS accesible desde otro dispositivo permite a un invitado autorizado entrar, consultar materiales, descargar y recuperar su avance. El correo vuelve a esa URL y los visitantes sin sesión no reciben contenido protegido. Hasta entonces, el piloto continúa local aunque las funciones y la base estén alojadas.

No se fija una fecha sin resolver URL, entorno y acceso al despliegue. Los pasos siguientes deben centrarse en estos bloqueos y no añadir nuevos temas por defecto.
