import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { sourceTopics } from "../src/data/source-topics.js";
import { parseMaterialPath } from "../src/data/material-contract.js";
const root = fileURLToPath(new URL("../", import.meta.url));
export function prepareTopic(id, check = false, stem = id, transaction = true) {
  const topic = sourceTopics.find((topic) => topic.id === id);
  assert.ok(topic, "Unknown reviewed topic ID");
  assert.match(stem, /^[a-z][a-z0-9-]+$/);
  const source = resolve(root, "../aprendizaje/02-programacion-basica", topic.folder);
  const files = [];
  function visit(folder) {
    for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name, "en"),
    )) {
      assert.ok(!entry.isSymbolicLink(), "Symlinks are not importable");
      const full = join(folder, entry.name);
      if (entry.isDirectory()) visit(full);
      else {
        const path = relative(source, full).replaceAll("\\", "/");
        parseMaterialPath(path);
        const bytes = readFileSync(full);
        assert.ok(bytes.length < 100000, "Material too large");
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        files.push({
          path,
          bytes: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          text,
        });
      }
    }
  }
  visit(source);
  assert.equal(files.length, topic.materialCount, "Topic changed: review before importing");
  const manifest = files.map(({ text, ...file }) => file);
  const output = join(root, ".local-content");
  if (check) {
    assert.deepEqual(
      JSON.parse(readFileSync(join(output, `${stem}-manifest.json`), "utf8")),
      manifest,
    );
    console.log(`PASS: ${id}, ${files.length} source hashes match`);
    return;
  }
  const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;
  const body = {
    title: topic.titles.es,
    format: topic.format,
    sourceLanguage: "es",
    materials: files,
  };
  const sql = `${transaction ? "begin;" : ""}
set local standard_conforming_strings = on;
insert into public.learning_content(activity_id,version,language,module_id,body,enabled)
values (${quote(id)},${topic.version},'es',${quote(topic.moduleId)},${quote(JSON.stringify(body))}::jsonb,true);
${topic.registerProgress ? `insert into public.learning_activities values (${quote(id)},${topic.version},${quote(topic.titles.es)},${quote(topic.titles.en)},'/acceso/',array[${topic.progress.checkpoints.map(quote).join(",")}],true);` : ""}
${transaction ? "commit;" : ""}
`;
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, `${stem}-manifest.json`), JSON.stringify(manifest, null, 2) + "\n");
  writeFileSync(join(output, `${stem}-import.sql`), sql);
  console.log(`Prepared ${id}: ${files.length} files. Nothing uploaded.`);
  return sql;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  prepareTopic(process.argv[2], process.argv.includes("--check"));
