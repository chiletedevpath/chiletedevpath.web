import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { sourceTopics } from "../../src/data/source-topics.js";
import { normalizeProgress } from "../../src/scripts/platform/learning-progress.js";
import { validateDisplayName } from "../../src/scripts/platform/profile.js";

const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const activity = "fundamentals-input-process-output";
const user = (id) => ({
  id,
  aud: "authenticated",
  role: "authenticated",
  email: id === a ? "a@example.invalid" : "b@example.invalid",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  app_metadata: {},
  user_metadata: {},
  factors: [{ id: `factor-${id}`, factor_type: "totp", status: "verified" }],
});
const session = (id, aal) => ({
  access_token: [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"),
    Buffer.from(
      JSON.stringify({
        sub: id,
        aal,
        role: "authenticated",
        aud: "authenticated",
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
      }),
    ).toString("base64url"),
    "test-signature",
  ].join("."),
  refresh_token: "test-refresh",
  token_type: "bearer",
  expires_in: 3600,
  user: user(id),
});
const row = (id, overrides = {}) => ({
  user_id: id,
  activity_id: activity,
  activity_version: 1,
  state: "in_progress",
  checkpoint: "check",
  revision: 1,
  reporting: "self_reported",
  updated_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

async function mockBackend(
  page,
  {
    loseFirstResponse = false,
    conflict = false,
    mfa = true,
    failRead = false,
    wrongProfile = false,
    loseProfileResponse = false,
    refreshError = null,
  } = {},
) {
  const records = new Map();
  const requests = [];
  const profiles = new Map([
    [a, "Estudiante A"],
    [b, "Estudiante B"],
  ]);
  const profileRequests = [];
  let lostProfile = loseProfileResponse;
  let lose = loseFirstResponse;
  let clash = conflict;
  let readFailure = failRead;
  await page.route("https://*.supabase.co/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const respond = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const bearer = route.request().headers().authorization?.replace("Bearer ", "");
    let id = a;
    try {
      id = JSON.parse(Buffer.from(bearer.split(".")[1], "base64url").toString()).sub;
    } catch {
      /* Public key requests have no user identity. */
    }
    if (path === "/auth/v1/token") {
      if (new URL(route.request().url()).searchParams.get("grant_type") === "refresh_token") {
        if (refreshError)
          return respond(
            { error_code: refreshError.code, msg: "test refresh failure" },
            refreshError.status,
          );
        return respond(session(id, "aal2"));
      }
      const data = session(
        route.request().postDataJSON().email === "b@example.invalid" ? b : a,
        "aal1",
      );
      if (!mfa) data.user.factors = [];
      return respond(data);
    }
    if (path === "/auth/v1/user") return respond({ ...user(id), ...(!mfa ? { factors: [] } : {}) });
    if (path.endsWith("/challenge"))
      return respond({ id: "test-challenge", expires_at: Math.floor(Date.now() / 1000) + 300 });
    if (path.endsWith("/verify")) return respond(session(id, "aal2"));
    if (path === "/auth/v1/logout") return respond({});
    if (path === "/rest/v1/rpc/can_delete_own_account") return respond(false);
    if (path === "/rest/v1/rpc/owner_student_directory")
      return respond({ code: "42501", message: "denied" }, 403);
    if (path === "/rest/v1/student_profiles") {
      expect(new URL(route.request().url()).searchParams.get("user_id")).toBe(`eq.${id}`);
      if (route.request().method() === "PATCH") {
        const payload = route.request().postDataJSON();
        expect(Object.keys(payload)).toEqual(["display_name"]);
        profileRequests.push(payload);
        profiles.set(id, payload.display_name);
        if (lostProfile) {
          lostProfile = false;
          return respond({ message: "response lost" }, 503);
        }
      }
      return respond({ user_id: wrongProfile ? b : id, display_name: profiles.get(id) });
    }
    if (path === "/rest/v1/student_progress") {
      if (readFailure) {
        readFailure = false;
        return respond({ code: "42501", message: "denied" }, 403);
      }
      return respond(records.get(id) || null);
    }
    if (path === "/rest/v1/rpc/save_activity_progress") {
      const payload = route.request().postDataJSON();
      requests.push(payload);
      expect(Object.keys(payload).sort()).toEqual([
        "p_activity_id",
        "p_checkpoint",
        "p_expected_revision",
        "p_request_id",
        "p_state",
        "p_version",
      ]);
      const current = records.get(id);
      if (current?.last_request_id === payload.p_request_id) return respond([current]);
      if (clash) {
        clash = false;
        records.set(id, row(id, { checkpoint: "compare" }));
        return respond({ code: "40001", message: "Progress changed" }, 409);
      }
      if ((current?.revision || 0) !== payload.p_expected_revision)
        return respond({ code: "40001", message: "Progress changed" }, 409);
      const saved = row(id, {
        checkpoint: payload.p_checkpoint,
        state: payload.p_state,
        revision: payload.p_expected_revision + 1,
        last_request_id: payload.p_request_id,
      });
      records.set(id, saved);
      if (lose) {
        lose = false;
        return respond({ message: "response lost" }, 503);
      }
      return respond([saved]);
    }
    throw new Error(`Unexpected mocked endpoint: ${path}`);
  });
  return { records, requests, profiles, profileRequests };
}

async function login(page, email = "a@example.invalid") {
  await page.locator("#access-email").fill(email);
  await page.locator("#access-password").fill("test-only-password");
  await page.locator('#access-login button[type="submit"]').click();
  await page.locator("#access-code").fill("123456");
  await page.locator("#access-verify button").click();
  await expect(page.locator("#learning-personal")).toBeVisible();
  await expect(page.locator("#learning-save-status")).not.toContainText("Consultando");
  await expect(page.locator("#access-logout")).toBeEnabled();
}

async function showMaterials(page, topic = "programming-variables") {
  await page.locator('[data-workspace-link][href="#workspace-materials"]').click();
  if (await page.locator("[data-topic-picker]").isVisible())
    await page.locator("[data-topic-picker]").selectOption(topic);
  else await page.locator(`[data-topic-select="${topic}"]`).click();
}

test("recorrido de estudio conecta modulo, temas, practica y contrato de avance", async ({
  page,
}) => {
  await mockBackend(page);
  const records = new Map();
  const reply = (route, data, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
  await page.route("https://*.supabase.co/rest/v1/student_progress?**", (route) => {
    const id = new URL(route.request().url()).searchParams.get("activity_id").replace("eq.", "");
    return reply(route, records.get(id) || null);
  });
  await page.route("https://*.supabase.co/rest/v1/rpc/save_activity_progress", (route) => {
    const payload = route.request().postDataJSON();
    const saved = row(a, {
      activity_id: payload.p_activity_id,
      state: payload.p_state,
      checkpoint: payload.p_checkpoint,
      revision: payload.p_expected_revision + 1,
    });
    records.set(payload.p_activity_id, saved);
    return reply(route, saved);
  });
  await page.route("https://*.supabase.co/functions/v1/learning-content?**", (route) => {
    const id = new URL(route.request().url()).searchParams.get("activity");
    if (id === "programming-variables")
      return reply(route, {
        activity_id: id,
        version: 1,
        language: "es",
        module_id: "programacion-basica",
        body: {
          title: "Variables",
          objective: "Sigue una asignación.",
          code: "int disponibles = 8;",
          questions: ["¿Cuál es el valor inicial?"],
          explanation: "El valor inicial es ocho.",
          reporting: "Avance declarado.",
        },
      });
    const materials = Array.from(
      { length: sourceTopics.find((topic) => topic.id === id).materialCount },
      (_, i) => {
        const path =
          i === 0
            ? "README.md"
            : `java/${i === 2 ? "practicas" : i === 3 ? "soluciones" : "ejemplos"}/Caso${i}.java`;
        const text = i === 0 ? "# Guía de prueba" : "class Caso {}";
        return {
          path,
          text,
          bytes: Buffer.byteLength(text),
          sha256: createHash("sha256").update(text).digest("hex"),
        };
      },
    );
    return reply(route, {
      activity_id: id,
      version: 1,
      language: "es",
      body: { format: "source-bundle-v1", materials },
    });
  });
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("[data-study-summary]")).toHaveText(
    "0 de 3 actividades marcadas como terminadas.",
  );
  await page.locator("[data-study-open]").click();
  const consoleTopic = page.locator('[data-topic-panel="programming-console"]');
  await expect(consoleTopic.locator("[data-console-count]")).toHaveText("10 de 10 materiales");
  await consoleTopic.locator('[data-study-stage="guide"]').click();
  await expect(consoleTopic.locator("[data-console-count]")).toHaveText("1 de 10 materiales");
  await consoleTopic.locator('[data-study-stage="practicas"]').click();
  await expect(consoleTopic.locator("[data-console-count]")).toHaveText("1 de 10 materiales");
  await consoleTopic.locator('[data-study-stage="soluciones"]').click();
  await expect(consoleTopic.locator('[data-study-stage="soluciones"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await consoleTopic.locator("[data-practice-complete]").click();
  await consoleTopic.locator("[data-study-overview]").click();
  await expect(page.locator("[data-study-summary]")).toHaveText(
    "1 de 3 actividades marcadas como terminadas.",
  );
  for (const theme of ["light", "dark"]) {
    await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `test-results/study-journey/module-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('[data-study-row="programming-console"] [data-study-go]').click();
  await expect(consoleTopic.locator("[data-console-files] details")).toHaveCount(10);
  await consoleTopic.locator('[data-study-go="programming-types"]').click();
  const types = page.locator('[data-topic-panel="programming-types"]');
  await expect(types.locator("[data-console-count]")).toHaveText("13 de 13 materiales");
  await page.screenshot({ path: "test-results/study-journey/lesson-desktop.png", fullPage: true });
  await types.locator("[data-practice-complete]").click();
  await types.locator('[data-study-go="programming-variables"]').click();
  const practice = page.locator('[data-topic-panel="programming-variables"]');
  await expect(practice.locator("[data-content-body]")).toBeVisible();
  await practice.locator("[data-practice-complete]").click();
  await practice.locator("[data-study-overview]").click();
  await expect(page.locator("[data-study-meter]")).toHaveAttribute("value", "3");
  await expect(page.locator("[data-study-open]")).toHaveText("Repasar módulo →");
  await page.getByText("Continuar Programación básica · 13 temas más", { exact: true }).click();
  await page.locator('.study-continuation [data-study-go="programming-operators"]').click();
  await expect(
    page.locator('[data-topic-panel="programming-operators"] [data-console-count]'),
  ).toHaveText("13 de 13 materiales");
  await showMaterials(page, "programming-integration");
  await page.locator('[data-topic-panel="programming-integration"] [data-console-open]').click();
  await expect(
    page.locator('[data-topic-panel="programming-integration"] [data-console-count]'),
  ).toHaveText("11 de 11 materiales");
  await page.reload();
  await login(page);
  await expect(page.locator("[data-study-summary]")).toHaveText(
    "3 de 3 actividades marcadas como terminadas.",
  );
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    page.locator("#access-logout").click(),
  ]);
  await expect(page.locator("[data-study-meter]")).toBeHidden();
  await expect(page.locator("[data-study-summary]")).toHaveText("Avance pendiente de consulta.");
});

test("login y MFA superpuestos abren el módulo sin cambiar la página del catálogo", async ({
  page,
}) => {
  await mockBackend(page);
  await page.goto("/ruta/software/");
  await page.locator('a[href="/acceso/?modulo=programacion-basica"]').first().click();
  const frame = page.frameLocator("[data-access-frame]");
  await login(frame);
  await expect(page.locator("[data-access-overlay]")).toHaveAttribute("data-connected", "true");
  await expect(frame.locator("#study-module-heading")).toHaveText("Programación básica");
  await expect(page).toHaveURL(/\/ruta\/software\/$/);
  await page.locator("[data-access-close]").click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("volver a la pestaña revoca también el acceso superpuesto", async ({ page }) => {
  await mockBackend(page, { refreshError: { status: 400, code: "refresh_token_not_found" } });
  await page.goto("/ruta/software/");
  await page.locator('a[href="/acceso/?modulo=programacion-basica"]').first().click();
  const account = page.frameLocator("[data-access-frame]");
  await login(account);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(account.locator("#access-status")).toContainText("ya no puede renovarse");
  await expect(account.locator("#access-login")).toBeVisible();
  await expect(account.locator("html")).toHaveAttribute("data-access-embedded", "true");
  await expect(page).toHaveURL(/\/ruta\/software\/$/);
});

test("el modulo no inventa avance cuando falla la consulta", async ({ page }) => {
  await mockBackend(page);
  await page.route("https://*.supabase.co/rest/v1/student_progress?**", (route) =>
    route.fulfill({ status: 403, contentType: "application/json", body: "{}" }),
  );
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("[data-study-summary]")).toHaveText("Avance pendiente de consulta.");
  await expect(page.locator("[data-study-meter]")).toBeHidden();
  await expect(page.locator("[data-study-open]")).toHaveText("Abrir módulo →");
});

test("espacio reorganizado separa aprendizaje, materiales y seguridad", async ({ page }) => {
  await mockBackend(page);
  await page.route("https://*.supabase.co/functions/v1/learning-content?**", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
  );
  await page.route("https://*.supabase.co/rest/v1/student_progress**", (route) => {
    const id = new URL(route.request().url()).searchParams.get("activity_id")?.replace("eq.", "");
    const record = row(a, { activity_id: id, checkpoint: id === activity ? "check" : "read" });
    return route.fulfill({ contentType: "application/json", body: JSON.stringify([record]) });
  });
  await page.route("https://*.supabase.co/rest/v1/rpc/can_delete_own_account", (route) =>
    route.fulfill({ contentType: "application/json", body: "true" }),
  );
  await page.goto("/acceso/");
  await login(page);
  for (const theme of ["light", "dark"]) {
    await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
    for (const [label, width, height] of [
      ["desktop", 1440, 1000],
      ["mobile", 390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.locator('[data-workspace-link][href="#learning-personal"]').click();
      await expect(page.locator("#workspace-materials")).toBeHidden();
      await expect(page.locator("#access-enroll")).toBeHidden();
      await expect(page.locator('[data-study-state="programming-variables"]')).toHaveText(
        "En curso",
      );
      await page.screenshot({
        path: `test-results/workspace-design/${label}-${theme}-learning.png`,
        fullPage: true,
      });
      await showMaterials(page, "programming-types");
      await expect(page.locator('[data-topic-panel="programming-console"]')).toBeHidden();
      await expect(page.locator('[data-topic-panel="programming-types"]')).toBeVisible();
      await expect(page.locator("#learning-personal")).toBeHidden();
      await page.screenshot({
        path: `test-results/workspace-design/${label}-${theme}-materials.png`,
        fullPage: true,
      });
      await page.locator('[data-workspace-link][href="#workspace-security"]').click();
      await expect(page.locator("#workspace-materials")).toBeHidden();
      await page.locator(".account-danger summary").click();
      await expect(page.locator("#deletion-form")).toBeVisible();
      await page.screenshot({
        path: `test-results/workspace-design/${label}-${theme}-security.png`,
        fullPage: true,
      });
      await page.locator(".account-danger summary").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
  }
  await page.locator('[data-workspace-link][href="#learning-personal"]').click();
  await page.locator('[data-study-row="programming-variables"] [data-study-go]').click();
  await expect(page.locator("#workspace-materials")).toBeVisible();
  await expect(page.locator('[data-topic-panel="programming-variables"]')).toBeVisible();
});

test("valida la respuesta antes de confirmar un guardado", () => {
  expect(normalizeProgress([row(a)], a).revision).toBe(1);
  for (const bad of [
    row(b),
    row(a, { state: "verified" }),
    row(a, { revision: 0 }),
    row(a, { activity_version: 2 }),
    row(a, { updated_at: "not-a-date" }),
    row(a, { state: "completed", checkpoint: "identify" }),
    [row(a), row(a)],
  ])
    expect(() => normalizeProgress(bad, a)).toThrow();
});

test("guarda, recupera, reintenta y separa dos sesiones sin enviar reflexiones", async ({
  page,
}) => {
  const backend = await mockBackend(page, { loseFirstResponse: true });
  await page.goto("/acceso/");
  await login(page);
  await page.locator("#learning-open").click();
  await page.locator("[name=prediction][value=pass]").check();
  await page.locator("#begin").click();
  await page.locator("#learning-save").click();
  await expect(page.locator("#learning-inline-status")).toContainText("No se confirmó");
  await page.locator("#learning-save").click();
  await expect(page.locator("#learning-inline-status")).toContainText("Guardado confirmado");
  expect(backend.requests[0].p_request_id).toBe(backend.requests[1].p_request_id);
  expect(backend.records.get(a).revision).toBe(1);
  await page.reload();
  await expect(page.locator("#access-practice")).toBeHidden();
  await login(page);
  await expect(page.locator("#learning-record")).toContainText("En curso · Comprueba");
  await expect(page.locator("#learning-open")).toHaveText("Continuar · Comprueba →");
  await page.locator("#learning-open").click();
  await expect(page.locator("#learning-inline-status")).toContainText(
    "Las respuestas no se conservan",
  );
  await page.locator("[name=prediction][value=pass]").check();
  await page.locator("#begin").click();
  for (let i = 0; i < 6; i++) await page.locator("#next").click();
  await page.locator("#open-compare").click();
  await page.locator("#open-explain").click();
  await page.locator("#explanation").fill("PRIVATE REFLECTION MUST NEVER LEAVE THIS PAGE");
  await page.locator('#reflection-form button[type="submit"]').click();
  await page.locator("#learning-save").click();
  await expect(page.locator("#learning-inline-status")).toContainText("Guardado confirmado");
  expect(backend.records.get(a).state).toBe("completed");
  expect(JSON.stringify(backend.requests)).not.toContain("PRIVATE REFLECTION");
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    page.locator("#access-logout").click(),
  ]);
  await login(page, "b@example.invalid");
  await expect(page.locator("#learning-record")).toHaveText("Todavía no hay un avance guardado.");
  await expect(page.locator("#learning-open")).toHaveText("Practicar Fundamentos →");
  await expect(page.locator("#access-practice")).toBeHidden();
  await expect(page.locator("#explanation")).toHaveValue("");
  await page.locator("#learning-open").click();
  await page.locator("#learning-save").click();
  await expect(page.locator("#learning-inline-status")).toContainText("Guardado confirmado");
  expect(backend.records.get(a).state).toBe("completed");
  expect(backend.records.get(b).state).toBe("in_progress");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});

test("un conflicto obliga a consultar antes de sobrescribir", async ({ page }) => {
  const backend = await mockBackend(page, { conflict: true });
  await page.goto("/acceso/");
  await login(page);
  await page.locator("#learning-open").click();
  await page.locator("#learning-save").click();
  await expect(page.locator("#learning-inline-status")).toContainText("cambió en otra sesión");
  await expect(page.locator("#learning-save")).toBeDisabled();
  expect(backend.requests).toHaveLength(1);
  await page.locator("#learning-reload").click();
  await expect(page.locator("#learning-record")).toContainText("Contrasta");
  await expect(page.locator("#learning-save")).toBeDisabled();
  expect(backend.requests).toHaveLength(1);
});

test("estudiante sin MFA usa solo su avance personal", async ({ page }) => {
  const backend = await mockBackend(page, { mfa: false });
  await page.goto("/acceso/");
  await page.locator("#access-email").fill("a@example.invalid");
  await page.locator("#access-password").fill("test-only-password");
  await page.locator('#access-login button[type="submit"]').click();
  await expect(page.locator("#learning-personal")).toBeVisible();
  await expect(page.locator("#access-verify")).toBeHidden();
  await expect(page.locator("[data-workspace-status] #access-status")).toBeVisible();
  await expect(page.locator("[data-workspace-identity] #access-identity")).toBeVisible();
  await expect(page.locator("[data-workspace-notices] #access-enroll")).toBeHidden();
  await page.locator('[data-workspace-link][href="#workspace-security"]').click();
  await expect(page.locator("[data-workspace-notices] #access-enroll")).toBeVisible();
  await page.locator('[data-workspace-link][href="#learning-personal"]').click();
  await expect(page.locator("[data-workspace-session] #access-logout")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `test-results-auth/polished-student-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  }
  await expect(page.locator("#access-permission")).toContainText(
    "no habilita operaciones administrativas",
  );
  await page.locator("#learning-open").click();
  await page.locator("#learning-save").click();
  await expect(page.locator("#learning-inline-status")).toContainText("Guardado confirmado");
  expect(backend.records.get(a).checkpoint).toBe("identify");
});

test("fallo de lectura bloquea guardado hasta consultar correctamente", async ({ page }) => {
  const backend = await mockBackend(page, { failRead: true });
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("#learning-save-status")).toContainText("No se pudo consultar");
  await expect(page.locator("#learning-open")).toBeDisabled();
  await expect(page.locator("#learning-save")).toBeDisabled();
  expect(backend.requests).toHaveLength(0);
  await page.locator("#learning-reload").click();
  await page.locator("#learning-open").click();
  await expect(page.locator("#learning-save")).toBeEnabled();
  await page.locator("#learning-save").click();
  await expect(page.locator("#learning-inline-status")).toContainText("Guardado confirmado");
});

test("el catálogo del espacio enlaza experiencias reales sin inventar avance", async ({ page }) => {
  await mockBackend(page);
  await page.goto("/acceso/");
  await login(page);
  const catalog = page.locator(".workspace-next");
  await expect(catalog.locator(".workspace-catalog-route")).toHaveCount(2);
  await expect(catalog.locator("[data-catalog-activity]")).toHaveCount(2);
  await expect(catalog.locator('[data-catalog-activity="pseudocode-decisions"] a')).toHaveAttribute(
    "href",
    "/ruta/software/pseudocodigo/decisiones/",
  );
  await expect(catalog.locator('[data-catalog-activity="pseudocode-decisions"]')).toContainText(
    "sin guardado",
  );
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `test-results-auth/catalog-${width}.png`, fullPage: true });
  }
});

test("nombre visible valida longitud real y rechaza controles", () => {
  expect(validateDisplayName("  Ana  ")).toBe("Ana");
  expect(validateDisplayName("A")).toBeNull();
  expect(validateDisplayName("a".repeat(61))).toBeNull();
  expect(validateDisplayName("Ana\nMaría")).toBeNull();
  expect(validateDisplayName("😀".repeat(60))).toBe("😀".repeat(60));
});

test("segundo tema reutiliza visor y conserva separado el primero", async ({ page }) => {
  await mockBackend(page);
  let saved = null;
  await page.route("https://*.supabase.co/rest/v1/student_progress?**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        new URL(route.request().url()).searchParams.get("activity_id") === "eq.programming-types"
          ? saved
          : null,
      ),
    }),
  );
  await page.route("https://*.supabase.co/rest/v1/rpc/save_activity_progress", (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.p_activity_id).toBe("programming-types");
    saved = row(a, {
      activity_id: "programming-types",
      checkpoint: payload.p_checkpoint,
      state: payload.p_state,
      revision: payload.p_expected_revision + 1,
    });
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(saved) });
  });
  const text = "# Reto JavaScript\nTexto como <script>no ejecutar</script>";
  const materials = Array.from({ length: 13 }, (_, i) => ({
    path: `javascript/retos/reto-${i}.md`,
    text,
    bytes: Buffer.byteLength(text),
    sha256: createHash("sha256").update(text).digest("hex"),
  }));
  await page.route("https://*.supabase.co/functions/v1/learning-content?**", (route) => {
    expect(new URL(route.request().url()).searchParams.get("activity")).toBe("programming-types");
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        activity_id: "programming-types",
        version: 1,
        language: "es",
        body: { format: "source-bundle-v1", materials },
      }),
    });
  });
  await page.goto("/acceso/");
  await login(page);
  const viewer = page.locator('[data-activity-id="programming-types"]');
  await showMaterials(page, "programming-types");
  await viewer.locator("[data-console-open]").click();
  await expect(viewer.locator("[data-console-files] details")).toHaveCount(13);
  await viewer.locator("[data-console-language]").selectOption("javascript");
  await viewer.locator("[data-console-kind]").selectOption("retos");
  await expect(viewer.locator("[data-console-count]")).toHaveText("13 de 13 materiales");
  await expect(viewer.locator("script")).toHaveCount(0);
  await viewer.locator("[data-practice-start]").click();
  await expect(viewer.locator("[data-practice-status]")).toHaveText("Guardado confirmado.");
  expect(saved.state).toBe("in_progress");
  const continuation = page.locator('[data-study-row="programming-types"]');
  await page.locator('[data-workspace-link][href="#learning-personal"]').click();
  await expect(continuation).toBeVisible();
  await continuation.locator("button").click();
  await expect(viewer.locator("[data-console-files] details")).toHaveCount(13);
  await expect(
    page.locator('[data-activity-id="programming-console"] [data-practice-record]'),
  ).toHaveText("Todavía no hay avance guardado.");
  await expect(
    page.locator('[data-activity-id="programming-console"] [data-console-files]'),
  ).toBeEmpty();
});

test("primer tema usa acceso privado solo en desarrollo, ES y EN", async ({ page }) => {
  for (const prefix of ["", "/en"]) {
    await page.goto(`${prefix}/ruta/software/programacion-basica/`);
    const topic = page.locator(".programming-topic").first();
    await topic.locator("summary").first().click();
    await expect(topic.locator('a[href^="/acceso/"]')).toHaveAttribute(
      "href",
      "/acceso/?actividad=programming-console#console-topic",
    );
    await expect(topic.locator('a[href*="github.com"]')).toHaveCount(0);
    await expect(
      page.locator(".programming-topic").nth(2).locator('a[href^="/acceso/"]').first(),
    ).toHaveCount(1);
  }
});

test("el tema privado verifica archivos y los elimina al cerrar sesión", async ({ page }) => {
  await mockBackend(page);
  await page.route("https://*.supabase.co/rest/v1/student_progress?**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        new URL(route.request().url()).searchParams.get("activity_id") === "eq.programming-console"
          ? row(a, { activity_id: "programming-console", checkpoint: "read" })
          : null,
      ),
    }),
  );
  const text = "Texto de prueba <script>no ejecutar</script>";
  const materials = Array.from({ length: 10 }, (_, i) => ({
    path: `java/ejemplos/Test${i}.java`,
    text,
    bytes: Buffer.byteLength(text),
    sha256: createHash("sha256").update(text).digest("hex"),
  }));
  await page.route("https://*.supabase.co/functions/v1/learning-content?**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        activity_id: "programming-console",
        version: 1,
        language: "es",
        body: { format: "source-bundle-v1", materials },
      }),
    }),
  );
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator('[data-study-state="programming-console"]')).toHaveText("En curso");
  await page.locator('[data-study-row="programming-console"] [data-study-go]').click();
  await expect(
    page.locator("[data-activity-id='programming-console'] [data-console-files] details"),
  ).toHaveCount(10);
  await expect(
    page.locator(
      "[data-activity-id='programming-console'] [data-console-progress] [data-practice-record]",
    ),
  ).toHaveText("En curso · Lectura de materiales.");
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page
      .locator("[data-activity-id='programming-console'] [data-console-filters]")
      .scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `test-results-auth/console-filters-${width}.png` });
  }
  await page
    .locator("[data-activity-id='programming-console'] [data-console-language]")
    .selectOption("scala");
  await expect(
    page.locator("[data-activity-id='programming-console'] [data-console-count]"),
  ).toHaveText("0 de 10 materiales");
  await page
    .locator("[data-activity-id='programming-console'] [data-console-language]")
    .selectOption("java");
  await page
    .locator("[data-activity-id='programming-console'] [data-console-files] summary")
    .first()
    .click();
  const downloaded = page.waitForEvent("download");
  await page
    .locator("[data-activity-id='programming-console'] [data-console-files] button")
    .first()
    .click();
  expect((await downloaded).suggestedFilename()).toBe("Test0.java");
  await expect(
    page.locator("[data-activity-id='programming-console'] [data-console-files] script"),
  ).toHaveCount(0);
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    page.locator("#access-logout").click(),
  ]);
  await expect(
    page.locator("[data-activity-id='programming-console'] [data-console-files]"),
  ).toBeEmpty();
  await expect(page.locator("[data-study-meter]")).toBeHidden();
});

test("variables guarda y recupera avance propio sin enviar respuestas", async ({ page }) => {
  await mockBackend(page);
  let saved = null;
  await page.route("https://*.supabase.co/rest/v1/student_progress?**", (route) => {
    const url = new URL(route.request().url());
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        url.searchParams.get("activity_id") === "eq.programming-variables" ? saved : null,
      ),
    });
  });
  await page.route("https://*.supabase.co/rest/v1/rpc/save_activity_progress", (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.p_activity_id).toBe("programming-variables");
    expect(Object.keys(payload)).toHaveLength(6);
    saved = {
      ...row(a),
      activity_id: "programming-variables",
      state: payload.p_state,
      checkpoint: payload.p_checkpoint,
      revision: payload.p_expected_revision + 1,
    };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(saved) });
  });
  await page.route("https://*.supabase.co/functions/v1/learning-content?**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        activity_id: "programming-variables",
        version: 1,
        language: "es",
        module_id: "programacion-basica",
        body: {
          title: "Variables",
          objective: "Prueba",
          code: "int n = 1;",
          questions: [],
          explanation: "Prueba",
          reporting: "Declarado por ti",
        },
      }),
    }),
  );
  await page.goto("/acceso/");
  await login(page);
  await showMaterials(page);
  await page.locator("[data-content-open]").click();
  await page.locator("[data-practice-start]").first().click();
  await expect(page.locator("[data-practice-status]").first()).toHaveText("Guardado confirmado.");
  await page.locator('[data-workspace-link][href="#learning-personal"]').click();
  await expect(page.locator('[data-study-state="programming-variables"]')).toHaveText("En curso");
  await page.reload();
  await login(page);
  await page.locator('[data-study-row="programming-variables"] [data-study-go]').click();
  await expect(page.locator("[data-content-body]")).toBeVisible();
  await page.locator("[data-practice-complete]").first().click();
  await expect(page.locator("[data-practice-record]").first()).toContainText("terminada");
  await expect(page.locator('[data-study-state="programming-variables"]')).toHaveText("Terminada");
  await page.reload();
  await login(page);
  await expect(page.locator("[data-practice-record]").first()).toContainText("terminada");
});

test("la práctica de cuenta se carga bajo demanda y se retira al salir", async ({ page }) => {
  await mockBackend(page);
  let calls = 0;
  await page.route("https://*.supabase.co/functions/v1/learning-content?**", (route) => {
    calls++;
    expect(route.request().headers().authorization).toMatch(/^Bearer /);
    expect(new URL(route.request().url()).searchParams.get("activity")).toBe(
      "programming-variables",
    );
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        activity_id: "programming-variables",
        version: 1,
        language: "es",
        module_id: "programacion-basica",
        body: {
          title: "Variables privadas",
          objective: "Objetivo de prueba",
          code: "<img src=x onerror=alert(1)>",
          questions: ["Una pregunta"],
          explanation: "Una respuesta",
          reporting: "Sin guardado",
        },
      }),
    });
  });
  await page.goto("/acceso/");
  await expect(page.locator("[data-protected-practice]")).toBeHidden();
  await login(page);
  expect(calls).toBe(0);
  await showMaterials(page);
  await page.locator("[data-content-open]").click();
  await expect(page.locator("[data-content-body]")).toBeVisible();
  await expect(page.locator("[data-content-code]")).toHaveText("<img src=x onerror=alert(1)>");
  await expect(page.locator("[data-content-code] img")).toHaveCount(0);
  expect(calls).toBe(1);
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    page.locator("#access-logout").click(),
  ]);
  await expect(page.locator("[data-content-body]")).toBeHidden();
  await expect(page.locator("[data-content-code]")).toHaveText("");
});

test("una denegación de contenido no muestra un éxito ni respuestas anteriores", async ({
  page,
}) => {
  await mockBackend(page);
  await page.route("https://*.supabase.co/functions/v1/learning-content?**", (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/json",
      body: '{"code":"DENIED"}',
    }),
  );
  await page.goto("/acceso/");
  await login(page);
  await showMaterials(page);
  await page.locator("[data-content-open]").click();
  await expect(page.locator("[data-content-status]")).toContainText("No se cargó contenido");
  await expect(page.locator("[data-content-body]")).toBeHidden();
});

test("perfil propio se guarda, recupera y no se hereda entre cuentas", async ({ page }) => {
  const backend = await mockBackend(page);
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("#profile-name")).toHaveValue("Estudiante A");
  await expect(page.locator("#profile-save")).toBeDisabled();
  await page.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await page.locator("#profile-name").fill("A");
  await expect(page.locator("#profile-save")).toBeDisabled();
  const name = '<img src=x onerror="alert(1)">';
  await page.locator("#profile-name").fill(name);
  await page.locator("#profile-save").click();
  await expect(page.locator("#profile-status")).toHaveText("Nombre guardado.");
  await expect(page.locator("#profile-greeting")).toHaveText(`Hola, ${name}.`);
  await expect(page.locator("#profile-greeting img")).toHaveCount(0);
  expect(backend.profileRequests).toEqual([{ display_name: name }]);
  await page.reload();
  await login(page);
  await expect(page.locator("#profile-name")).toHaveValue(name);
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    page.locator("#access-logout").click(),
  ]);
  await login(page, "b@example.invalid");
  await expect(page.locator("#profile-name")).toHaveValue("Estudiante B");
  expect(backend.profiles.get(a)).toBe(name);
});

test("perfil ajeno en una respuesta no habilita edición", async ({ page }) => {
  const backend = await mockBackend(page, { wrongProfile: true });
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("#profile-status")).toContainText("No se pudo consultar");
  await expect(page.locator("#profile-name")).toBeDisabled();
  await expect(page.locator("#profile-save")).toBeDisabled();
  await expect(page.locator("#profile-greeting")).toHaveText("");
  expect(backend.profileRequests).toHaveLength(0);
});

test("perfil no muestra éxito si se pierde la confirmación", async ({ page }) => {
  await mockBackend(page, { loseProfileResponse: true });
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("#profile-name")).toHaveValue("Estudiante A");
  await page.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await page.locator("#profile-name").fill("Nombre nuevo");
  await page.locator("#profile-save").click();
  await expect(page.locator("#profile-status")).toContainText("No se confirmó");
  await expect(page.locator("#profile-greeting")).toHaveText("Hola, Estudiante A.");
  await page.locator("#profile-reload").click();
  await expect(page.locator("#profile-name")).toHaveValue("Nombre nuevo");
  await expect(page.locator("#profile-status")).toHaveText("Perfil consultado.");
});

test("revocación confirmada retira perfil, avance y práctica", async ({ page }) => {
  await mockBackend(page, { refreshError: { status: 400, code: "refresh_token_not_found" } });
  await page.goto("/acceso/");
  await login(page);
  await page.locator("#learning-open").click();
  await expect(page.locator("#profile-greeting")).toContainText("Estudiante A");
  await page.locator("#access-check-session").click();
  await expect(page.locator("#access-status")).toContainText("ya no puede renovarse");
  await expect(page.locator("#access-session")).toBeHidden();
  await expect(page.locator("#access-practice")).toBeHidden();
  await expect(page.locator("#profile-name")).toHaveValue("");
  await expect(page.locator("#learning-record")).toHaveText("");
  expect(page.url()).not.toContain("expired");
});

test("fallo temporal de renovación no declara revocación", async ({ page }) => {
  await mockBackend(page, { refreshError: { status: 429, code: "over_request_rate_limit" } });
  await page.goto("/acceso/");
  await login(page);
  await page.locator("#access-check-session").click();
  await expect(page.locator("#access-status")).toContainText("No se ha confirmado una revocación");
  await page.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await expect(page.locator("#profile-personal")).toBeVisible();
  await page.getByRole("link", { name: "Aprendizaje", exact: true }).click();
  await expect(page.locator("#learning-personal")).toBeVisible();
});

test("renovación válida conserva los datos del titular", async ({ page }) => {
  await mockBackend(page);
  await page.goto("/acceso/");
  await login(page);
  await page.locator("#access-check-session").click();
  await expect(page.locator("#access-status")).toHaveText("Sesión renovada y vigente.");
  await expect(page.locator("#profile-name")).toHaveValue("Estudiante A");
});

test("opt-in conserva sesión al navegar y salir la retira", async ({ page }) => {
  await mockBackend(page);
  await page.goto("/acceso/");
  await page.locator("#access-remember-tab").check();
  await login(page);
  await expect(page.locator("#profile-name")).toHaveValue("Estudiante A");
  await page.goto("/ruta/");
  await page.locator("[data-account-entry]").click();
  const account = page.frameLocator("[data-access-frame]");
  await expect(account.locator("#profile-name")).toHaveValue("Estudiante A");
  await expect(account.locator("#access-login")).toBeHidden();
  await account.locator("#access-logout").click();
  await expect(account.locator("#access-login")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("cdp-pilot-tab-session"))).toBeNull();
});

test("práctica pública enlaza al espacio y volver conserva el trabajo en memoria", async ({
  page,
}) => {
  await mockBackend(page);
  await page.goto("/ruta/software/fundamentos/entrada-proceso-salida/");
  await page.getByRole("link", { name: "Entrar a mi aprendizaje" }).click();
  const account = page.frameLocator("[data-access-frame]");
  await expect(account.locator("#workspace-context")).toContainText("Fundamentos");
  await login(account);
  await expect(account.locator("#workspace-owner-link")).toBeHidden();
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `test-results-auth/workspace-${width}.png`, fullPage: true });
  }
  await account.getByRole("link", { name: "Aprendizaje", exact: true }).click();
  await expect(account.locator("#learning-personal h2:visible").first()).toBeFocused();
  await account.locator("#learning-open").click();
  await account.locator("#grade-1").fill("16");
  await account.locator("#workspace-back").click();
  await expect(account.locator("#access-practice")).toBeHidden();
  await expect(account.locator("#learning-personal h2:visible").first()).toBeFocused();
  await account.locator("#learning-open").click();
  await expect(account.locator("#grade-1")).toHaveValue("16");
  await account.locator("#learning-save").click();
  await expect(account.locator("#learning-inline-status")).toContainText("Guardado confirmado");
});

test("volver al foco comprueba revocación sin pulsar el botón", async ({ page }) => {
  await mockBackend(page, { refreshError: { status: 400, code: "refresh_token_not_found" } });
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("#profile-name")).toHaveValue("Estudiante A");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator("#access-status")).toContainText("ya no puede renovarse");
  await expect(page.locator("#access-session")).toBeHidden();
});

test("retorno válido no roba foco ni repite renovación en una ráfaga", async ({ page }) => {
  await mockBackend(page);
  await page.goto("/acceso/");
  await login(page);
  await expect(page.locator("#profile-name")).toHaveValue("Estudiante A");
  let refreshes = 0;
  page.on("request", (request) => {
    if (request.url().includes("grant_type=refresh_token")) refreshes++;
  });
  await page.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await page.locator("#profile-name").focus();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator("#access-status")).toHaveText("Sesión renovada y vigente.");
  await expect(page.locator("#profile-name")).toBeFocused();
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
  });
  expect(refreshes).toBe(1);
});
