import test from "node:test";
import assert from "node:assert/strict";
import { createTabSession, TAB_SESSION_KEY } from "../../src/scripts/platform/tab-session.js";
const store = () => {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
};
test("por defecto solo memoria y ningún token persistido", () => {
  const storage = store();
  const session = createTabSession(storage);
  session.setItem("sdk", "test-token");
  assert.equal(session.getItem("sdk"), "test-token");
  assert.equal(storage.getItem(TAB_SESSION_KEY), null);
  assert.equal(createTabSession(storage).getItem("sdk"), null);
});
test("opt-in restaura y renovar no extiende treinta minutos", () => {
  const storage = store();
  let now = 1000;
  const session = createTabSession(storage, () => now);
  session.enable(true);
  session.setItem("sdk", "test-token");
  now += 100000;
  const restored = createTabSession(storage, () => now);
  assert.equal(restored.getItem("sdk"), "test-token");
  restored.setItem("sdk", "test-renewed");
  now = 1801001;
  assert.equal(restored.getItem("sdk"), null);
  assert.equal(storage.getItem(TAB_SESSION_KEY), null);
});
test("borrado y almacenamiento corrupto no restauran", () => {
  const storage = store();
  storage.setItem(TAB_SESSION_KEY, "broken");
  const session = createTabSession(storage);
  assert.equal(session.enabled, false);
  session.enable(true);
  session.setItem("sdk", "fake");
  session.clear();
  assert.equal(createTabSession(storage).enabled, false);
});
