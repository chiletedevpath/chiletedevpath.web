// This fixed example traces a decision; it is not a pseudocode interpreter.
export function validAge(value) {
  const raw = String(value).trim();
  return /^\d{1,3}$/.test(raw) && Number(raw) <= 120;
}

export function evaluateAge(value) {
  if (!validAge(value)) throw new RangeError("Invalid age");
  const age = Number(value);
  return { age, allowed: age >= 18, branch: age >= 18 ? "allow" : "deny" };
}

export function traceAge(value) {
  const result = evaluateAge(value);
  return [
    { line: 1, node: "start", message: "start", value: null },
    { line: 2, node: "start", message: "define", value: null },
    { line: 3, node: "read", message: "read", value: result.age },
    { line: 4, node: "condition", message: "condition", value: result.age },
    { line: result.allowed ? 5 : 7, node: result.branch, message: "output", value: result.age },
    { line: 9, node: "end", message: "end", value: result.age },
  ];
}
