import { test, expect } from "@playwright/test";
import { validMetrics } from "../../src/scripts/platform/owner-metrics.js";

const sample = {
  confirmed_students: 12,
  active_students: 10,
  suspended_students: 2,
  students_with_progress: 7,
  students_updated_30d: 3,
  started_records: 14,
  completed_records: 5,
  snapshot_at: "2026-11-05T12:00:00Z",
};

test("contrato rechaza totales incoherentes y acepta cero real", () => {
  expect(validMetrics(sample)).toBeTruthy();
  for (const invalid of [
    { confirmed_students: -1 },
    { active_students: 99 },
    { started_records: 2 },
    { completed_records: 15 },
    { students_updated_30d: 8 },
    { snapshot_at: "invalid" },
    { confirmed_students: "12" },
  ]) {
    expect(validMetrics({ ...sample, ...invalid })).toBeFalsy();
  }
  expect(
    validMetrics(
      Object.fromEntries(
        Object.entries(sample).map(([key, value]) => [key, key === "snapshot_at" ? value : 0]),
      ),
    ),
  ).toBeTruthy();
});

test("métricas cargan agregados, retiran datos ante error y al salir", async ({ page }) => {
  await page.goto("/acceso/");
  await page.evaluate(async (sample) => {
    const { initOwnerMetrics } = await import("/src/scripts/platform/owner-metrics.js");
    window.metricsFail = false;
    window.metricsTest = initOwnerMetrics(
      { rpc: async () => (window.metricsFail ? { error: { code: "42501" } } : { data: sample }) },
      document,
    );
    document.querySelector("#access-session").hidden = false;
    document.querySelector("#access-verified").hidden = false;
    document.querySelector("[data-platform-access]").dataset.workspaceView = "owner-panel";
    document.querySelector("#owner-panel").hidden = false;
    await window.metricsTest.activate();
  }, sample);
  await expect(page.locator('[data-metric="confirmed_students"]')).toHaveText("12");
  await expect(page.locator('[data-metric="completed_records"]')).toHaveText("5");
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `test-results-auth/metrics-${width}.png`, fullPage: true });
  }
  await page.evaluate(() => {
    window.metricsFail = true;
  });
  await page.locator("#owner-metrics-reload").click();
  await expect(page.locator("#owner-metrics-status")).toContainText("No se pudieron");
  await expect(page.locator("#owner-metrics-values")).toBeHidden();
  await expect(page.locator('[data-metric="confirmed_students"]')).toBeEmpty();
  await page.evaluate(() => window.metricsTest.reset());
  await expect(page.locator("#owner-metrics-status")).toBeEmpty();
});

test("respuesta atrasada no recupera métricas tras salir", async ({ page }) => {
  await page.goto("/acceso/");
  await page.evaluate(async (sample) => {
    const { initOwnerMetrics } = await import("/src/scripts/platform/owner-metrics.js");
    let resolve;
    const panel = initOwnerMetrics(
      {
        rpc: () =>
          new Promise((done) => {
            resolve = done;
          }),
      },
      document,
    );
    const pending = panel.activate();
    panel.reset();
    resolve({ data: sample });
    await pending;
  }, sample);
  await expect(page.locator('[data-metric="confirmed_students"]')).toBeEmpty();
  await expect(page.locator("#owner-metrics-values")).toBeHidden();
});
