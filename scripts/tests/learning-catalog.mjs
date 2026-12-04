import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { getLearningCatalog, getLearningActivity } from "../../src/data/learning-catalog.js";
import { normalizeActivityProgress } from "../../src/scripts/platform/progress-contract.js";

const id = "fundamentals-input-process-output";
const row = {
  user_id: "student-a",
  activity_id: id,
  activity_version: 1,
  checkpoint: "identify",
  state: "in_progress",
  revision: 1,
  reporting: "self_reported",
  updated_at: "2026-11-28T12:00:00Z",
};

test("catalog has stable bilingual IDs and the five agreed public modules", () => {
  const es = getLearningCatalog();
  const en = getLearningCatalog("en");
  const modules = es.flatMap((path) => path.modules);
  assert.equal(modules.length, 22);
  assert.equal(new Set(modules.map((module) => module.id)).size, 22);
  assert.deepEqual(
    modules.filter((module) => module.access === "public").map((module) => module.id),
    [
      "fundamentos",
      "pseudocodigo",
      "excel-entorno-datos",
      "excel-formato-presentacion",
      "excel-formulas-referencias",
    ],
  );
  assert.deepEqual(
    en.map((path) => path.id),
    es.map((path) => path.id),
  );
  for (const language of ["es", "en"]) {
    for (const activity of getLearningCatalog(language)
      .flatMap((path) => path.modules)
      .flatMap((module) => module.activities)) {
      if (activity.delivery === "authenticated") {
        assert.equal(activity.href, "/acceso/");
        assert.equal(
          activity.access,
          activity.id.startsWith("excel-")
            ? modules.find((module) => module.id === activity.moduleId).access
            : "account",
        );
        continue;
      }
      assert.ok(existsSync(new URL(`../../src/pages${activity.href}index.astro`, import.meta.url)));
    }
  }
});

test("catalog does not invent persistence for the decisions experience", () => {
  assert.equal(getLearningActivity("pseudocode-decisions").progress, null);
  assert.equal(getLearningActivity("unknown"), undefined);
  assert.throws(() => normalizeActivityProgress(row, "student-a", "pseudocode-decisions"));
});

test("existing SQL seed and activity contract agree", () => {
  const sql = readFileSync(
    new URL("../../supabase/migrations/202611050002_progress.sql", import.meta.url),
    "utf8",
  );
  const activity = getLearningActivity(id);
  assert.ok(sql.includes(`'${activity.id}', ${activity.version},`));
  assert.ok(sql.includes(`'${activity.href}'`));
  assert.ok(
    sql.includes(`array[${activity.progress.checkpoints.map((point) => `'${point}'`).join(",")}]`),
  );
});

test("progress rejects another student, unknown checkpoints and premature completion", () => {
  assert.equal(normalizeActivityProgress(row, "student-a", id).checkpoint, "identify");
  for (const change of [
    { user_id: "student-b" },
    { activity_version: 2 },
    { checkpoint: "visit" },
    { state: "completed" },
    { revision: 0 },
    { reporting: "verified" },
    { updated_at: null },
  ])
    assert.throws(() => normalizeActivityProgress({ ...row, ...change }, "student-a", id));
  assert.throws(() => normalizeActivityProgress(row, "", id));
  assert.throws(() => normalizeActivityProgress([row, row], "student-a", id));
  assert.equal(
    normalizeActivityProgress(
      { ...row, checkpoint: "explain", state: "completed" },
      "student-a",
      id,
    ).state,
    "completed",
  );
});
