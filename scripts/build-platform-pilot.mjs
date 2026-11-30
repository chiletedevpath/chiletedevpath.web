import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { PILOT_ORIGIN } from "../src/data/platform-environment.js";

const result = spawnSync(
  process.execPath,
  ["node_modules/astro/bin/astro.mjs", "build", "--outDir", "dist-pilot", "--site", PILOT_ORIGIN],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PUBLIC_PLATFORM_PILOT: "true",
      PUBLIC_PLATFORM_PILOT_ORIGIN: PILOT_ORIGIN,
    },
  },
);
if (result.error || result.status !== 0) process.exit(result.status || 1);
for (const path of [
  "acceso/index.html",
  "acceso/confirmacion/index.html",
  "acceso/recuperacion/solicitar/index.html",
  "acceso/recuperacion/restablecer/index.html",
])
  if (!existsSync(`dist-pilot/${path}`)) throw new Error(`Missing pilot page: ${path}`);
for (const path of [
  "acceso/diseno/index.html",
  "acceso/vista/estudiante/index.html",
  "acceso/vista/propietario/index.html",
])
  if (existsSync(`dist-pilot/${path}`)) throw new Error(`Internal page leaked: ${path}`);
if (readFileSync("dist-pilot/sitemap-0.xml", "utf8").includes("/acceso/"))
  throw new Error("Access pages must not be indexed");
if (readFileSync("dist-pilot/acceso/index.html", "utf8").includes("/acceso/vista/"))
  throw new Error("Internal preview links must not be published");
copyFileSync("pilot/_headers", "dist-pilot/_headers");
writeFileSync("dist-pilot/robots.txt", "User-agent: *\nDisallow: /\n", "utf8");
console.log(
  "Pilot artifact verified in dist-pilot. Not deployed; remote configuration still required.",
);
