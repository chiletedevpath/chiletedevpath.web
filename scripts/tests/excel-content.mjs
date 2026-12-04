import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { excelPractices } from "../../src/data/excel-practices.js";
import { getLearningPaths } from "../../src/data/ruta.js";
import { excelTopics } from "../../src/data/excel-topics.js";
import { validateWorkbookBundle } from "../../src/data/workbook-contract.js";
import { createHash, webcrypto } from "node:crypto";

const digest = webcrypto.subtle.digest.bind(webcrypto.subtle);
const definition = excelTopics[0];
const bytes = Buffer.from([80, 75, 3, 4, 1, 2, 3, 4]);
const file = () => ({
  path: `practicas/${definition.files[0]}`,
  bytes: bytes.length,
  base64: bytes.toString("base64"),
  sha256: createHash("sha256").update(bytes).digest("hex"),
});
const bundle = () => ({
  activity_id: definition.id,
  module_id: definition.moduleId,
  version: 1,
  language: "es",
  body: { format: "workbook-bundle-v1", sourceLanguage: "es", materials: [file()] },
});

test("workbook delivery validates identity, explicit filenames, bytes and SHA-256", async () => {
  const result = await validateWorkbookBundle(bundle(), definition, digest);
  assert.deepEqual(Buffer.from(result[0].bytes), bytes);
  assert.equal(result[0].name, definition.files[0]);
  for (const change of [
    { path: "../secret.xlsx" },
    { path: "practicas/unknown.xlsx" },
    { path: "practicas/run.xlsm" },
    { bytes: 250001 },
    { bytes: 7 },
    { sha256: "0".repeat(64) },
    { base64: "not base64" },
    { base64: Buffer.from("NOTAZIP!").toString("base64") },
  ]) {
    const row = bundle();
    Object.assign(row.body.materials[0], change);
    await assert.rejects(validateWorkbookBundle(row, definition, digest));
  }
  for (const change of [
    { activity_id: "other" },
    { module_id: "other" },
    { version: 2 },
    { language: "en" },
  ])
    await assert.rejects(validateWorkbookBundle({ ...bundle(), ...change }, definition, digest));
  const duplicate = bundle();
  duplicate.body.materials.push(file());
  await assert.rejects(validateWorkbookBundle(duplicate, definition, digest));
});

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
