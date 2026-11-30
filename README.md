# Chilete DevPath Web

Sitio de aprendizaje de tecnologías de Adrian Pisco. Incluye rutas de software y
productividad con datos, proyectos, recursos y un piloto de acceso personal.

## Estado de la entrega

Revisión: 30/11/2026.

| Entorno     | Dirección                                 | Alcance                                                           |
| ----------- | ----------------------------------------- | ----------------------------------------------------------------- |
| Web pública | https://chiletedevpath.com/               | Publicación desde `main` con GitHub Pages                         |
| Piloto      | https://piloto.chiletedevpath.com/acceso/ | Invitados autorizados, Supabase de pruebas y Worker independiente |
| Desarrollo  | http://127.0.0.1:4401/acceso/             | Revisión local del mismo acceso real                              |

El propietario aceptó el panel alojado de Aprendizaje, Materiales, Mi perfil y
Seguridad. Hay dos temas importados de Programación básica: consola y tipos, con
10 y 13 archivos respectivamente, además de la práctica de Variables. El avance
es declarado por el estudiante; no evalúa ni ejecuta su código. Las fuentes
originales en GitHub siguen públicas.

El registro permanece restringido y requiere confirmación por correo. El piloto
no es producción general: no se han trasladado las cuentas a un entorno definitivo
ni se ha abierto el registro. El estado, la evidencia y los límites están en
[Salida del piloto](docs/plataforma/18-salida-piloto.md).

El código de entrega se mantiene en `entrega/piloto-acceso`. Un push a esa rama no
despliega la web principal. Un push a `main` sí activa el workflow de GitHub Pages;
integrar y publicar requieren aprobación separada. El piloto se despliega con
Wrangler y no con ese workflow.

## Tecnologías y estructura

Astro estático, HTML, CSS y JavaScript. TypeScript comprueba los contratos de
datos. Supabase aporta Auth, PostgreSQL con RLS y funciones de entrega privada.
Brevo envía el correo de autenticación. El contacto usa Turnstile, Cloudflare
Workers y EmailJS. Playwright cubre navegación y flujos con respuestas simuladas.

| Directorio        | Responsabilidad                                          |
| ----------------- | -------------------------------------------------------- |
| `src/pages/`      | Rutas públicas ES/EN y páginas reales de acceso          |
| `src/components/` | Interfaz pública, experiencias y espacio personal        |
| `src/data/`       | Catálogos, módulos, contratos y configuración del piloto |
| `src/scripts/`    | Interacciones, sesión, avance y entrega de materiales    |
| `src/styles/`     | Estilos por núcleo, componentes y experiencias           |
| `public/`         | Recursos estáticos publicados                            |
| `supabase/`       | Migraciones, funciones y pruebas SQL                     |
| `worker/`         | Servicio de contacto y sus pruebas                       |
| `pilot/`          | Dominio y cabeceras del alojamiento del piloto           |
| `scripts/`        | Validaciones, importación controlada y pruebas           |
| `tests/`          | Pruebas de navegador públicas y de plataforma            |
| `docs/`           | Decisiones y evidencias por etapa                        |

Las maquetas de `/acceso/diseno/` y `/acceso/vista/` se retiraron tras sustituirse
por el panel real. Su antecedente permanece en Git y en el expediente histórico;
no son rutas vigentes.

## Desarrollo

Requiere Node.js 24 y npm. Ejecutar desde la raíz del repositorio:

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 4401
```

Tomar `.env.example` como referencia para crear la configuración local. No guardar
contraseñas ni claves privadas en variables `PUBLIC_*`: su contenido llega al
navegador. El registro local exige el origen exacto `http://127.0.0.1:4401`.

```sh
npm run format:check
npm run dependencies:check
npm run modules:check
npm run data:check
npm run data:typecheck
npm run platform:unit:test
npm run worker:test
npm run contact:test
```

Build y comprobaciones de la web pública:

```sh
npm run build
npm run pwa:check
npm run pwa:test
npx playwright install chromium
npm run ui:test
```

El build normal excluye las páginas de cuenta. `npm run preview` sirve ese build,
no el panel de desarrollo. Las pruebas de plataforma usan un servidor de desarrollo
separado en el puerto 4401 por defecto, el mismo origen autorizado para el registro.

```sh
npm run platform:ui:test
npm run platform:db:test
npm run build:pilot
npm run pilot:check
```

`platform:db:test` necesita Docker y la imagen local `postgres:17-alpine`; crea
un contenedor desechable sin puertos ni montajes. No utiliza Supabase remoto.
`dependencies:check` consulta los avisos de npm y falla ante alertas moderadas o
superiores, incluidas las dependencias de compilación. Necesita acceso al registro.
`platform:delivery:check` encadena las comprobaciones locales, genera ambos builds
y hace un dry-run de Wrangler; no despliega. Un resultado correcto no sustituye
la aceptación alojada ni una auditoría completa de seguridad.

## Publicación y datos privados

- `npm run build:pilot` genera `dist-pilot/` para el subdominio aprobado, sin maquetas,
  con acceso fuera del sitemap y cabeceras de caché privada.
- `npm run pilot:deploy` actualiza solo el piloto. Requiere sesión de Wrangler y
  aprobación de publicación; no abre el registro ni cambia Supabase.
- No repetir migraciones o importaciones aplicadas. Revisar destino, versión y
  evidencia antes de cualquier operación remota.
- Los archivos `.env*` salvo `.env.example`, `.local-content/`, compilados y resultados de pruebas
  no se versionan. Los paquetes privados de importación no pertenecen a `public/`.
- No eliminar archivos de evidencia, bases de datos o material original como parte
  de una limpieza de cachés. `node_modules/`, `.astro/` y los builds son regenerables,
  pero pueden estar en uso por el servidor local.

## Contacto y correo

El navegador utiliza la clave pública de Turnstile y el endpoint de contacto.
`TURNSTILE_SECRET` y `EMAILJS_PRIVATE_KEY` permanecen en Cloudflare; los ejemplos
locales solo documentan nombres. Los identificadores públicos están en
`worker/wrangler.jsonc` y `src/data/contact.js`.

El Worker exige Turnstile y limita tres solicitudes por minuto por IP. No es una
cuota diaria ni mensual. Se debe vigilar el consumo en EmailJS; no se contratan
ampliaciones automáticamente. Ante una respuesta incierta, la interfaz no anuncia
una entrega confirmada. Las pruebas automatizadas no envían correo real.

El correo de Auth usa Brevo en Supabase de pruebas, separado del formulario de
contacto. La recuperación y confirmación del piloto utilizan retornos HTTPS
exactos. La recuperación de MFA perdido y la eliminación real no están validadas
en la última entrega alojada; consultar sus límites antes de ofrecerlas al público.

## Documentación

- [Expediente de plataforma](docs/plataforma/README.md): estado y contratos vigentes.
- [Salida del piloto](docs/plataforma/18-salida-piloto.md): publicación, aceptación y pendientes.
- `docs/migracion/`: antecedentes de la web pública; sus cifras y pendientes son históricos.
- [Historial de versiones](CHANGELOG.md): entregas publicadas de la web principal.

La versión de la web se obtiene de `package.json` (`4.13.3`). No se cambia solo
por sincronizar una rama o actualizar el piloto. No se declara certificación ISO,
conformidad WCAG completa ni ausencia de vulnerabilidades.

El contenido mantiene autoría identificada, instrucciones directas y límites
explícitos. Los materiales educativos se distinguen de las evidencias de proyectos.

## Autor

Adrian Pisco · Chilete DevPath.
