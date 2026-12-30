import { test, expect } from "@playwright/test";
import { CANDIDATE_PLATFORM_URL } from "../../src/data/platform-environment.js";

for (const width of [390, 1440]) {
  test(`acceso candidato superpuesto conserva catalogo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/ruta/software/");
    await page.locator('a[href*="/acceso/"]').first().click();
    await expect(page).toHaveURL(/\/ruta\/software\/$/);
    const dialog = page.locator("[data-access-overlay]");
    await expect(dialog).toBeVisible();
    const frame = page.frameLocator("[data-access-frame]");
    await expect(frame.locator("#access-login")).toBeVisible();
    await expect(frame.locator("#registration-form")).toHaveCount(0);
    await expect(frame.locator("#registration-tab")).toBeHidden();
    const box = await dialog.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `test-results-auth/candidate-${width}.png` });
    await page.locator("[data-access-close]").click();
    await expect(dialog).not.toBeVisible();
  });
}

test("codigo rechazado no abre Mi camino ni conserva el codigo", async ({ page }) => {
  await page.route(`${CANDIDATE_PLATFORM_URL}/auth/v1/**`, (route) =>
    route.fulfill({
      status: route.request().url().includes("/otp") ? 200 : 403,
      contentType: "application/json",
      body: route.request().url().includes("/otp")
        ? "{}"
        : JSON.stringify({ code: "otp_expired", msg: "Expired" }),
    }),
  );
  await page.goto("/acceso/");
  await page.locator("#access-email").fill("candidate@example.invalid");
  await page.getByRole("button", { name: "Enviar código", exact: true }).click();
  await page.locator("#access-password").fill("000000");
  await page.getByRole("button", { name: "Verificar código", exact: true }).click();
  await expect(page.locator("#access-status")).toContainText("No se pudo iniciar sesión");
  await expect(page.locator("#access-session")).toBeHidden();
  await expect(page.locator("#access-password")).toHaveValue("");
});

test("invitacion conecta Mi camino, practica, avance y salida sin registro", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000001";
  const user = {
    id,
    aud: "authenticated",
    role: "authenticated",
    email: "candidate@example.invalid",
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: {},
    user_metadata: {},
    factors: [],
  };
  const jwt = [
    Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"),
    Buffer.from(
      JSON.stringify({
        sub: id,
        aal: "aal1",
        aud: "authenticated",
        role: "authenticated",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64url"),
    "fixture",
  ].join(".");
  let saved = null;
  let otpRequests = 0;
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route("https://*.supabase.co/**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    expect(url.origin).toBe(CANDIDATE_PLATFORM_URL);
    const respond = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (url.pathname === "/auth/v1/otp") {
      expect(request.postDataJSON().create_user).toBe(false);
      otpRequests++;
      return respond({});
    }
    if (url.pathname === "/auth/v1/verify") {
      expect(request.postDataJSON().token).toBe("123456");
      return respond({
        access_token: jwt,
        refresh_token: "fixture-refresh",
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    }
    if (url.pathname === "/auth/v1/user") return respond(user);
    if (url.pathname === "/auth/v1/logout") return respond({});
    if (url.pathname === "/rest/v1/student_profiles")
      return respond({ user_id: id, display_name: "Estudiante candidato" });
    if (url.pathname === "/rest/v1/rpc/can_delete_own_account") return respond(false);
    if (url.pathname === "/rest/v1/student_progress")
      return respond(
        url.searchParams.get("activity_id") === "eq.programming-variables" ? saved : null,
      );
    if (url.pathname === "/rest/v1/rpc/save_activity_progress") {
      const payload = request.postDataJSON();
      expect(payload.p_activity_id).toBe("programming-variables");
      saved = {
        user_id: id,
        activity_id: payload.p_activity_id,
        activity_version: payload.p_version,
        checkpoint: payload.p_checkpoint,
        state: payload.p_state,
        revision: 1,
        updated_at: new Date().toISOString(),
        reporting: "self_reported",
      };
      return respond([saved]);
    }
    if (url.pathname === "/functions/v1/learning-content")
      return respond({
        activity_id: "programming-variables",
        version: 1,
        language: "es",
        module_id: "programacion-basica",
        body: {
          title: "Variables",
          objective: "Comprueba el valor",
          code: "int disponibles = 8;",
          explanation: "Valor inicial",
          reporting: "self_reported",
          questions: ["Que valor tiene?"],
        },
      });
    throw new Error(`Unexpected candidate endpoint: ${url.pathname}`);
  });
  await page.goto("/acceso/");
  await expect(page.locator("#registration-form")).toHaveCount(0);
  await expect(page.locator("#registration-tab")).toBeHidden();
  await page.locator("#access-email").fill(user.email);
  await page.getByRole("button", { name: "Enviar código", exact: true }).click();
  await expect(page.getByRole("button", { name: "Verificar código", exact: true })).toBeVisible();
  await page.locator("#access-password").fill("123456");
  await page.getByRole("button", { name: "Verificar código", exact: true }).click();
  await expect(page.locator("#workspace-greeting")).toHaveText("Hola, Estudiante candidato.");
  await page.getByRole("button", { name: "Resolver práctica", exact: false }).first().click();
  await expect(page.locator("[data-content-title]")).toHaveText("Variables");
  await page.locator("[data-protected-practice] [data-practice-start]").first().click();
  await expect(
    page.locator("[data-protected-practice] [data-practice-record]").first(),
  ).toContainText("En curso");
  await page.locator("[data-protected-practice] [data-practice-reload]").first().click();
  await expect(
    page.locator("[data-protected-practice] [data-practice-record]").first(),
  ).toContainText("En curso");
  await page.locator("#access-logout").click();
  await expect(page.locator("#access-login")).toBeVisible();
  await expect(page.locator("[data-content-title]")).toBeEmpty();
  await expect(page.getByRole("button", { name: "Enviar código", exact: true })).toBeVisible();
  expect(otpRequests).toBe(1);
  expect(saved?.user_id).toBe(id);
  expect(failures).toEqual([]);
});
