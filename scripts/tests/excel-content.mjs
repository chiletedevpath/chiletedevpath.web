import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { excelPractices } from "../../src/data/excel-practices.js";
import { getLearningPaths } from "../../src/data/ruta.js";

test("Excel delivery has twelve explicit XLSX files across ten modules", () => {
  const modules = getLearningPaths().find((path) => path.id === "excel-productivity").modules;
  assert.deepEqual(
    Object.keys(excelPractices),
    modules.map((module) => module.id),
  );
  assert.equal(Object.values(excelPractices).flat().length, 12);
  for (const names of Object.values(excelPractices)) {
    assert.equal(new Set(names).size, names.length);
    for (const name of names) assert.match(name, /^[a-z0-9][a-z0-9-]*\.xlsx$/);
  }
  assert.equal(modules.filter((module) => module.access === "public").length, 3);
});

test("generated workbook bodies remain outside versioned and public assets", () => {
  const ignored = readFileSync(new URL("../../.gitignore", import.meta.url), "utf8");
  assert.ok(ignored.split(/\r?\n/).includes(".local-content/"));
  const script = readFileSync(new URL("../prepare-excel-content.mjs", import.meta.url), "utf8");
  assert.ok(!script.includes("on conflict"), "Imports must not overwrite an existing activity");
  assert.ok(!script.includes("service_role"));
});
