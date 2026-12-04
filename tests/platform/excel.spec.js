import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { excelTopics } from "../../src/data/excel-topics.js";

const id = "00000000-0000-4000-8000-000000000001";
// Transport fixture only. Actual XLSX bytes are checked by platform:db:test -- --excel.
const workbookBytes = Buffer.from([80, 75, 3, 4, 1, 2, 3, 4]);
const user = {
  id,
  aud: "authenticated",
  role: "authenticated",
  email: "excel@example.invalid",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  app_metadata: {},
  user_metadata: {},
  factors: [],
};
const token = () =>
  [
    Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"),
    Buffer.from(
      JSON.stringify({
        sub: id,
        role: "authenticated",
        aud: "authenticated",
        aal: "aal1",
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
      }),
    ).toString("base64url"),
    "test-signature",
  ].join(".");

async function setup(page, { corrupt = false, failProgress = false, delayed = false } = {}) {
  const records = new Map();
  let downloads = 0;
  await page.route("https://*.supabase.co/**", async (route) => {
    const url = new URL(route.request().url());
    const reply = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (url.pathname === "/auth/v1/token")
      return reply({
        access_token: token(),
        refresh_token: "test-refresh",
        token_type: "bearer",
        expires_in: 3600,
        user,
      });
    if (url.pathname === "/auth/v1/user") return reply(user);
    if (url.pathname === "/auth/v1/logout") return reply({});
    if (url.pathname === "/rest/v1/student_profiles")
      return reply({ user_id: id, display_name: "Estudiante" });
    if (url.pathname === "/rest/v1/rpc/can_delete_own_account") return reply(false);
    if (url.pathname === "/rest/v1/rpc/owner_student_directory")
      return reply({ code: "42501" }, 403);
    if (url.pathname === "/rest/v1/student_progress") {
      expect(url.searchParams.get("user_id")).toBe(`eq.${id}`);
      const activity = url.searchParams.get("activity_id").slice(3);
      if (failProgress && activity === excelTopics[0].id) return reply({ message: "denied" }, 403);
      return reply(records.get(activity) || null);
    }
    if (url.pathname === "/rest/v1/rpc/save_activity_progress") {
      const body = route.request().postDataJSON();
      const previous = records.get(body.p_activity_id);
      if ((previous?.revision || 0) !== body.p_expected_revision)
        return reply({ code: "40001" }, 409);
      const saved = {
        user_id: id,
        activity_id: body.p_activity_id,
        activity_version: body.p_version,
        checkpoint: body.p_checkpoint,
        state: body.p_state,
        revision: body.p_expected_revision + 1,
        reporting: "self_reported",
        updated_at: new Date().toISOString(),
      };
      records.set(saved.activity_id, saved);
      return reply([saved]);
    }
    if (url.pathname === "/functions/v1/learning-content") {
      downloads++;
      expect(route.request().headers().authorization).toMatch(/^Bearer /);
      const topic = excelTopics.find((item) => item.id === url.searchParams.get("activity"));
      const bytes = workbookBytes;
      const file = {
        path: `practicas/${topic.files[0]}`,
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        base64: bytes.toString("base64"),
      };
      if (corrupt) file.sha256 = "0".repeat(64);
      if (delayed) await new Promise((resolve) => setTimeout(resolve, 1200));
      return reply({
        activity_id: topic.id,
        module_id: topic.moduleId,
        version: 1,
        language: "es",
        body: { format: topic.format, sourceLanguage: "es", materials: [file] },
      });
    }
    throw new Error(`Unexpected mocked endpoint ${url.pathname}`);
  });
  return { records, downloads: () => downloads };
}

async function login(page, query = "") {
  await page.goto(`/acceso/${query}`);
  await page.locator("#access-email").fill("excel@example.invalid");
  await page.locator("#access-password").fill("test-only-password");
  await page.locator('#access-login button[type="submit"]').click();
  await expect(page.locator("#access-logout")).toBeEnabled();
  await expect(page.locator("[data-global-summary]")).toContainText("de 27");
}

async function openExcel(page) {
  await page.locator('[data-workspace-link][href="#workspace-materials"]').click();
  if (await page.locator("[data-topic-picker]").isVisible())
    await page.locator("[data-topic-picker]").selectOption(excelTopics[0].id);
  else {
    await page.locator("[data-course-picker]").selectOption("excel");
    await page.locator(`[data-topic-select="${excelTopics[0].id}"]`).click();
  }
  const area = page.locator(`[data-excel-topic][data-activity-id="${excelTopics[0].id}"]`);
  await area.locator("[data-excel-open]").click();
  return area;
}

test("Excel downloads exact workbook bytes and saves only explicit progress", async ({ page }) => {
  const backend = await setup(page);
  await login(page);
  expect(backend.downloads()).toBe(0);
  const area = await openExcel(page);
  await expect(area.locator("[data-excel-status]")).toContainText("1 libro disponible");
  expect(backend.records.size).toBe(0);
  const downloadPromise = page.waitForEvent("download");
  await area
    .getByRole("button", { name: "Descargar 00-registro-recursos.xlsx", exact: true })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("00-registro-recursos.xlsx");
  const actual = await readFile(await download.path());
  expect(actual.equals(workbookBytes)).toBe(true);
  await area.locator("[data-practice-complete]").click();
  await expect(area.locator("[data-practice-status]")).toHaveText("Guardado confirmado.");
  await page.locator('[data-workspace-link][href="#learning-personal"]').click();
  await expect(page.locator("[data-global-summary]")).toHaveText("1 de 27 actividades terminadas.");
  await page.locator("#access-logout").click();
  await expect(page.locator("[data-excel-files] button")).toHaveCount(0);
  await expect(page.locator("[data-global-meter]")).toBeHidden();
  await login(page);
  await expect(page.locator("[data-global-summary]")).toHaveText("1 de 27 actividades terminadas.");
});

test("Excel rejects corrupted content without offering downloads", async ({ page }) => {
  await setup(page, { corrupt: true });
  await login(page);
  const area = await openExcel(page);
  await expect(area.locator("[data-excel-status]")).toContainText("No se pudieron verificar");
  await expect(area.locator("[data-excel-files] button")).toHaveCount(0);
  await expect(area.locator("[data-excel-progress]")).toBeHidden();
});

test("a failed Excel progress query never becomes zero progress", async ({ page }) => {
  await setup(page, { failProgress: true });
  await page.goto("/acceso/");
  await page.locator("#access-email").fill("excel@example.invalid");
  await page.locator("#access-password").fill("test-only-password");
  await page.locator('#access-login button[type="submit"]').click();
  await expect(page.locator("#access-logout")).toBeEnabled();
  await expect(page.locator("[data-global-summary]")).toHaveText("Avance pendiente de consulta.");
  await expect(page.locator("[data-global-meter]")).toBeHidden();
  const area = await openExcel(page);
  await expect(area.locator("[data-practice-start]")).toBeDisabled();
});

for (const width of [1440, 390]) {
  test(`Excel layout fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page);
    await login(page);
    const area = await openExcel(page);
    await expect(area.locator("[data-excel-status]")).toContainText("1 libro disponible");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(
      area.getByRole("button", { name: "Descargar 00-registro-recursos.xlsx", exact: true }),
    ).toBeVisible();
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `test-results-auth/excel-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  });
}

test("late Excel responses cannot restore files after logout", async ({ page }) => {
  const backend = await setup(page, { delayed: true });
  await login(page);
  await openExcel(page);
  await expect.poll(backend.downloads).toBe(1);
  await page.locator("#access-logout").click();
  await expect(page.locator("#access-login")).toBeVisible();
  await page.waitForTimeout(1400);
  await expect(page.locator("[data-excel-files] button")).toHaveCount(0);
  await expect(page.locator("[data-excel-progress]:visible")).toHaveCount(0);
});

test("restricted Excel module opens inside the existing login overlay", async ({ page }) => {
  await setup(page);
  await page.goto("/ruta/excel/");
  await page.locator('a[href="/acceso/?modulo=excel-limpieza-organizacion"]').click();
  const frame = page.frameLocator("[data-access-frame]");
  await frame.locator("#access-email").fill("excel@example.invalid");
  await frame.locator("#access-password").fill("test-only-password");
  await frame.locator('#access-login button[type="submit"]').click();
  const topic = frame.locator('[data-excel-topic][data-activity-id="excel-limpieza-organizacion"]');
  await expect(topic.locator("[data-excel-status]")).toHaveText("1 libro disponible.");
  await expect(page).toHaveURL(/\/ruta\/excel\/$/);
  await expect(frame.locator("[data-course-picker]")).toHaveValue("excel");
});
