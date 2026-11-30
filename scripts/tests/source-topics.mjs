import test from "node:test";
import assert from "node:assert/strict";
import { parseMaterialPath } from "../../src/data/material-contract.js";
import { sourceTopics } from "../../src/data/source-topics.js";
import { prepareTopic } from "../prepare-learning-topic.mjs";

test("material paths explicitly bind language, extension and category", () => {
  assert.equal(parseMaterialPath("javascript/retos/ficha-recurso.md").kind, "retos");
  assert.equal(parseMaterialPath("README.md").language, "guide");
  for (const path of [
    "../secret",
    "java/ejemplos/../../key.java",
    "javascript/ejemplos/run.java",
    "java/ejemplos/test.exe",
    "java/ejemplos/a..java",
    "https://example.com/a.js",
  ])
    assert.throws(() => parseMaterialPath(path));
});
test("two reviewed topics reuse one bundle format and have distinct identities", () => {
  assert.equal(new Set(sourceTopics.map((topic) => topic.id)).size, 2);
  assert.deepEqual(
    sourceTopics.map((topic) => topic.materialCount),
    [10, 13],
  );
  assert.ok(
    sourceTopics.every((topic) => topic.format === "source-bundle-v1" && topic.version === 1),
  );
  assert.equal(sourceTopics.find((topic) => topic.id === "programming-types").prepared, false);
  assert.equal(
    sourceTopics.find((topic) => topic.id === "programming-types").registerProgress,
    true,
  );
  assert.throws(() => prepareTopic("../../arbitrary"));
});
