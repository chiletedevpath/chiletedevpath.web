import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = resolve(root, "../aprendizaje/02-programacion-basica/01-entorno-y-entrada-salida");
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
      assert.match(
        path,
        /^(README\.md|(java|scala)\/(ejemplos|practicas|soluciones)\/[\w.-]+\.(java|scala))$/,
      );
      const bytes = readFileSync(full);
      assert.ok(bytes.length < 100000, "Material too large for text import");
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
assert.equal(files.length, 10, "Review required: topic file count changed");
const manifest = files.map(({ text, ...file }) => file);
const body = {
  title: "Entorno, sintaxis y entrada/salida",
  format: "source-bundle-v1",
  sourceLanguage: "es",
  materials: files,
};
const literal = JSON.stringify(body).replaceAll("'", "''");
const sql = `begin;
-- Import once. A duplicate is an error, never a silent overwrite.
insert into public.learning_content(activity_id,version,language,module_id,body,enabled)
values ('programming-console',1,'es','programacion-basica','${literal}'::jsonb,true);
do $$ begin
  if (select jsonb_array_length(body->'materials') from public.learning_content
      where activity_id='programming-console' and version=1 and language='es') <> 10
  then raise exception 'Incomplete topic import'; end if;
end $$;
commit;
`;
if (process.argv.includes("--check")) {
  const stored = JSON.parse(
    readFileSync(join(root, ".local-content/console-manifest.json"), "utf8"),
  );
  assert.deepEqual(stored, manifest, "Source changed since preparation; review and regenerate");
  console.log("PASS: ten source files match manifest hashes and byte counts");
} else {
  const output = join(root, ".local-content");
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, "console-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  writeFileSync(join(output, "console-import.sql"), sql);
  console.log(
    `Prepared ${files.length} files (${files.reduce((sum, file) => sum + file.bytes, 0)} bytes) in .local-content; nothing uploaded.`,
  );
}
