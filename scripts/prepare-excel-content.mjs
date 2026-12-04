import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { excelPractices } from "../src/data/excel-practices.js";
import { getLearningPaths } from "../src/data/ruta.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;

export function prepareExcelContent({ check = false } = {}) {
  const curriculum = realpathSync(resolve(root, "../aprendizaje"));
  const modules = getLearningPaths().find((path) => path.id === "excel-productivity").modules;
  const translated = getLearningPaths("en").find(
    (path) => path.id === "excel-productivity",
  ).modules;
  assert.equal(modules.length, 10, "Review changes to the Excel curriculum before importing");
  const manifest = [];
  const statements = [];
  for (const module of modules) {
    const url = new URL(module.href);
    const prefix = "/chiletedevpath/aprendizaje/tree/main/";
    assert.equal(url.hostname, "github.com");
    assert.ok(url.pathname.startsWith(prefix));
    const folder = decodeURIComponent(url.pathname.slice(prefix.length));
    assert.ok(folder.startsWith("excel-y-productividad/"));
    const names = excelPractices[module.id];
    assert.ok(names?.length, "Missing reviewed workbook list");
    const materials = names.map((name) => {
      assert.match(name, /^[a-z0-9][a-z0-9-]*\.xlsx$/);
      const full = resolve(curriculum, folder, "practicas", name);
      for (let current = full; current !== curriculum; current = dirname(current)) {
        assert.ok(current.startsWith(curriculum + sep), "Source outside curriculum");
        assert.ok(!lstatSync(current).isSymbolicLink(), "Symlinks are not importable");
      }
      const canonical = realpathSync(full);
      assert.ok(canonical.startsWith(curriculum + sep));
      const bytes = readFileSync(canonical);
      assert.ok(bytes.length > 0 && bytes.length <= 250000, "Workbook size requires review");
      assert.equal(bytes.subarray(0, 4).toString("hex"), "504b0304", "Expected XLSX ZIP container");
      const material = {
        path: `practicas/${name}`,
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        base64: bytes.toString("base64"),
      };
      assert.ok(Buffer.from(material.base64, "base64").equals(bytes));
      manifest.push({
        activityId: module.id,
        source: relative(curriculum, canonical).replaceAll("\\", "/"),
        path: material.path,
        bytes: material.bytes,
        sha256: material.sha256,
      });
      return material;
    });
    const body = {
      format: "workbook-bundle-v1",
      sourceLanguage: "es",
      title: module.title,
      materials,
    };
    const en = translated.find((item) => item.id === module.id);
    assert.ok(en);
    statements.push(
      `insert into public.learning_content(activity_id,version,language,module_id,body,enabled) values (${quote(module.id)},1,'es',${quote(module.id)},${quote(JSON.stringify(body))}::jsonb,true);`,
      `insert into public.learning_activities(activity_id,version,title_es,title_en,path,checkpoints,enabled) values (${quote(module.id)},1,${quote(module.title)},${quote(en.title)},'/acceso/',array['read','compare'],true);`,
    );
  }
  assert.equal(manifest.length, 12, "Review workbook additions or removals");
  const output = resolve(root, ".local-content");
  const manifestPath = resolve(output, "excel-manifest.json");
  const sql = `begin;\nset local standard_conforming_strings = on;\nset local statement_timeout = '30s';\n${statements.join("\n")}\ncommit;\n`;
  const sqlPath = resolve(output, "excel-import.sql");
  if (check) {
    assert.deepEqual(JSON.parse(readFileSync(manifestPath, "utf8")), manifest);
    assert.equal(readFileSync(sqlPath, "utf8"), sql, "Import differs from reviewed sources");
  } else {
    mkdirSync(output, { recursive: true });
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(sqlPath, sql);
  }
  return { modules: modules.length, files: manifest.length, manifest };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = prepareExcelContent({ check: process.argv.includes("--check") });
  console.log(
    `${result.modules} Excel modules, ${result.files} byte-preserved workbooks. Local only; not uploaded.`,
  );
}
