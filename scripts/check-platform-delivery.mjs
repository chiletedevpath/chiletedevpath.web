import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const npm = process.env.npm_execpath;
if (!npm) throw new Error("Ejecuta npm run platform:delivery:check desde la raíz del proyecto.");
const checks = [
  "dependencies:check",
  "format:check",
  "modules:check",
  "data:check",
  "data:typecheck",
  "platform:unit:test",
  "platform:db:test",
  "build",
  "pwa:check",
  "ui:test",
  "platform:ui:test",
  "pwa:test",
  "build:pilot",
  "pilot:check",
];
const failed = [];
for (const script of checks) {
  console.log(`\nDELIVERY: ${script}`);
  const result = spawnSync(process.execPath, [resolve(npm), "run", script], {
    stdio: "inherit",
    timeout: 360000,
    env: { ...process.env, PLATFORM_TEST_PORT: "4401" },
  });
  if (result.error || result.status !== 0) failed.push(script);
}
console.log(
  failed.length
    ? `NO APTO: ${failed.join(", ")}`
    : "PASS: comprobaciones locales de entrega. No equivale a aprobación de publicación ni a validación remota.",
);
process.exitCode = failed.length ? 1 : 0;
