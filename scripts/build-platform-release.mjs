import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { CANDIDATE_PLATFORM_URL, RELEASE_ORIGIN } from "../src/data/platform-environment.js";

const result = spawnSync(
  process.execPath,
  [
    "node_modules/astro/bin/astro.mjs",
    "build",
    "--outDir",
    "dist-release",
    "--site",
    RELEASE_ORIGIN,
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PUBLIC_PLATFORM_RELEASE: "true",
      PUBLIC_PLATFORM_RELEASE_ORIGIN: RELEASE_ORIGIN,
      PUBLIC_PLATFORM_CANDIDATE: "true",
      PUBLIC_PLATFORM_PILOT: "false",
      PUBLIC_PLATFORM_URL: CANDIDATE_PLATFORM_URL,
      PUBLIC_PLATFORM_PUBLISHABLE_KEY: "sb_publishable_8l8LGe-wRxElMS1aF2l9ww_Ml2CwXyx",
    },
  },
);
if (result.error || result.status !== 0) process.exit(result.status || 1);
const html = readFileSync("dist-release/acceso/index.html", "utf8");
assert.ok(html.includes(CANDIDATE_PLATFORM_URL));
assert.ok(html.includes('data-candidate="true"'));
assert.ok(!html.includes('id="registration-form"'));
assert.ok(html.includes("/acceso/_astro/"));
assert.ok(!readFileSync("dist-release/sitemap-0.xml", "utf8").includes("/acceso/"));
for (const path of ["invitacion", "confirmacion", "recuperacion", "diseno", "vista"])
  assert.ok(!existsSync(`dist-release/acceso/${path}`), `Unexpected access page: ${path}`);
function checkFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) checkFiles(path);
    else
      assert.ok(
        !/\.(?:sql|cdpbak|dpapi|xlsx|java|scala|map)$/i.test(entry.name),
        `Private or debug artifact: ${path}`,
      );
  }
}
checkFiles("dist-release");
console.log(
  "PASS: integrated release artifact prepared in dist-release; candidate only, signup absent, private sources excluded. Not deployed.",
);
