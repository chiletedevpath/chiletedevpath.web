import { readdirSync, statSync } from "node:fs";
import { resolve, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { getLearningPaths } from "../src/data/ruta.js";

const source = resolve(fileURLToPath(new URL("../../aprendizaje/", import.meta.url)));
function inventory(folder) {
  const files = [];
  function visit(path) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (
        entry.name.startsWith(".") ||
        ["node_modules", "target", "bin", "obj", "dist", "__pycache__"].includes(entry.name)
      )
        continue;
      const full = join(path, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile())
        files.push({
          path: relative(source, full).replaceAll("\\", "/"),
          bytes: statSync(full).size,
        });
    }
  }
  visit(folder);
  return files;
}
const modules = getLearningPaths().flatMap((path) =>
  path.modules.map((module) => {
    const marker = "/tree/main/";
    const url = new URL(module.href);
    const suffix = url.pathname.includes(marker)
      ? decodeURIComponent(url.pathname.split(marker)[1])
      : null;
    if (
      !suffix ||
      url.hostname !== "github.com" ||
      !url.pathname.startsWith("/chiletedevpath/aprendizaje/")
    )
      return {
        id: module.id,
        access: module.access,
        source: null,
        files: [],
        status: "needs-source-review",
      };
    const folder = resolve(source, suffix);
    if (!folder.startsWith(source + "\\")) throw new Error("Source outside curriculum");
    try {
      return {
        id: module.id,
        access: module.access,
        source: suffix,
        files: inventory(folder),
        status: "inventoried",
      };
    } catch (error) {
      if (error.code === "ENOENT")
        return {
          id: module.id,
          access: module.access,
          source: suffix,
          files: [],
          status: "source-missing",
        };
      throw error;
    }
  }),
);
if (process.argv.includes("--json")) console.log(JSON.stringify(modules, null, 2));
else
  for (const module of modules)
    console.log(
      `${module.id} | ${module.access} | ${module.files.length} files | ${module.files.reduce((sum, file) => sum + file.bytes, 0)} bytes | ${module.status}`,
    );
