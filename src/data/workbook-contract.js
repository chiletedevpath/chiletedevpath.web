// Accept only the exact, reviewed workbook set for this topic.
export async function validateWorkbookBundle(row, definition, digest) {
  if (
    row?.activity_id !== definition.id ||
    row.version !== definition.version ||
    row.module_id !== definition.moduleId ||
    row.language !== "es" ||
    row.body?.format !== "workbook-bundle-v1" ||
    row.body.sourceLanguage !== "es" ||
    !Array.isArray(row.body.materials) ||
    row.body.materials.length !== definition.files.length
  )
    throw new Error("Invalid workbook bundle");
  const seen = new Set();
  const result = [];
  for (const file of row.body.materials) {
    if (
      typeof file?.path !== "string" ||
      !definition.files.some((name) => file.path === `practicas/${name}`) ||
      seen.has(file.path) ||
      !Number.isInteger(file.bytes) ||
      file.bytes < 4 ||
      file.bytes > 250000 ||
      !/^[a-f0-9]{64}$/.test(file.sha256) ||
      typeof file.base64 !== "string" ||
      file.base64.length !== 4 * Math.ceil(file.bytes / 3) ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.base64)
    )
      throw new Error("Invalid workbook");
    seen.add(file.path);
    const bytes = Uint8Array.from(atob(file.base64), (character) => character.charCodeAt(0));
    if (
      bytes.length !== file.bytes ||
      bytes[0] !== 80 ||
      bytes[1] !== 75 ||
      bytes[2] !== 3 ||
      bytes[3] !== 4
    )
      throw new Error("Invalid workbook bytes");
    const hash = Array.from(new Uint8Array(await digest("SHA-256", bytes)), (value) =>
      value.toString(16).padStart(2, "0"),
    ).join("");
    if (hash !== file.sha256) throw new Error("Workbook integrity failed");
    result.push({ name: file.path.slice("practicas/".length), bytes });
  }
  return result;
}
