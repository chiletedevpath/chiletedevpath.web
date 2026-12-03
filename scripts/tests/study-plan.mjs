import test from "node:test";
import assert from "node:assert/strict";
import { getProgrammingStudyPlan, getLearningActivity } from "../../src/data/learning-catalog.js";

test("study plan uses only existing activities and preserves educational order", () => {
  const steps = getProgrammingStudyPlan();
  assert.deepEqual(
    steps.map((step) => step.id),
    ["programming-console", "programming-types", "programming-variables"],
  );
  assert.equal(steps.filter((step) => step.kind === "material").length, 2);
  assert.equal(
    steps.reduce((sum, step) => sum + step.materialCount, 0),
    23,
  );
  for (const step of steps) {
    assert.ok(step.goal);
    assert.ok(getLearningActivity(step.id).progress);
    assert.equal(getLearningActivity(step.id).moduleId, "programacion-basica");
    assert.equal("body" in step, false);
  }
});
