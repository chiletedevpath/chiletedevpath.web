export function parseMaterialPath(path) {
  if (path === "README.md") return { language: "guide", kind: "guide", filename: path };
  if (path === "laboratorio-seguimiento-aprendices.md")
    return { language: "guide", kind: "practicas", filename: path };
  if (typeof path !== "string") throw new Error("Invalid material path");
  const match =
    /^(java|scala|javascript|typescript)\/(ejemplos|practicas|soluciones|retos)\/([A-Za-z0-9_-][A-Za-z0-9_.-]*\.(java|scala|js|ts|md))$/.exec(
      path,
    );
  if (!match || match[3].includes("..")) throw new Error("Invalid material path");
  const extensions = {
    java: ["java", "md"],
    scala: ["scala", "md"],
    javascript: ["js", "md"],
    typescript: ["ts", "md"],
  };
  if (!extensions[match[1]].includes(match[4])) throw new Error("Language/extension mismatch");
  return { language: match[1], kind: match[2], filename: match[3] };
}
