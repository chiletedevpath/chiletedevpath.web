// Integer hundredths keep the decision independent of display rounding.
export function parseGrade(value) {
  const raw = String(value).trim().replace(",", ".");
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(raw)) return null;
  const number = Number(raw);
  return number <= 20 ? Math.round(number * 100) : null;
}

export function evaluateGrades(values) {
  if (!Array.isArray(values) || values.length !== 3)
    throw new TypeError("Three grades are required");
  const parsed = values.map(parseGrade);
  const invalid = parsed.flatMap((value, index) => (value === null ? [index + 1] : []));
  if (invalid.length) return { kind: "invalid", invalid, sum: null, mean: null };
  const sum = parsed.reduce((total, value) => total + value, 0);
  return { kind: sum >= 3300 ? "pass" : "fail", invalid: [], sum: sum / 100, mean: sum / 300 };
}

export function traceGrades(values) {
  const result = evaluateGrades(values);
  const steps = [
    { part: "goal", node: "input", message: "goal" },
    { part: "input", node: "input", message: "input" },
    {
      part: "validation",
      node: "validation",
      message: result.kind === "invalid" ? "invalid" : "valid",
    },
  ];
  if (result.kind !== "invalid")
    steps.push(
      { part: "process", node: "process", operation: "sum", message: "sum" },
      { part: "process", node: "process", operation: "mean", message: "mean" },
    );
  steps.push(
    {
      part: "output",
      node: "output",
      message: result.kind === "invalid" ? "invalidOutput" : "output",
    },
    { part: "output", node: "output", message: "end" },
  );
  return steps;
}
