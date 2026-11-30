import { test, expect } from "@playwright/test";

const subject = "00000000-0000-4000-8000-000000000001";
function token(aal) {
  return [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"),
    Buffer.from(
      JSON.stringify({
        sub: subject,
        aud: "authenticated",
        role: "authenticated",
        aal,
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
      }),
    ).toString("base64url"),
    "test-signature",
  ].join(".");
}
test("acceso, enrolamiento PNG, MFA, permiso remoto y salida sin persistencia", async ({
  page,
}) => {
  let verified = false;
  let enrolled = false;
  let verifiedCode = null;
  let failures = 0;
  const user = () => ({
    id: subject,
    aud: "authenticated",
    role: "authenticated",
    email: "test@example.invalid",
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { provider: "email" },
    user_metadata: {},
    factors: enrolled
      ? [
          {
            id: "test-factor",
            factor_type: "totp",
            status: verified ? "verified" : "unverified",
            friendly_name: "test",
          },
        ]
      : [],
  });
  const session = (aal) => ({
    access_token: token(aal),
    refresh_token: "test-refresh",
    token_type: "bearer",
    expires_in: 3600,
    user: user(),
  });
  await page.route("https://*.supabase.co/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    const respond = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (method === "OPTIONS") return respond({});
    if (path === "/auth/v1/token") return respond(session("aal1"));
    if (path === "/auth/v1/user") return respond(user());
    if (path === "/rest/v1/student_profiles")
      return respond({ user_id: subject, display_name: "Estudiante" });
    if (path === "/rest/v1/student_progress") return respond(null);
    if (path === "/rest/v1/rpc/can_delete_own_account") return respond(false);
    if (path === "/auth/v1/factors" && method === "POST") {
      enrolled = true;
      return respond({
        id: "test-factor",
        type: "totp",
        totp: {
          qr_code: "not-used-svg",
          secret: "TESTONLY",
          uri: "otpauth://totp/Test?secret=JBSWY3DPEHPK3PXP&issuer=Test",
        },
      });
    }
    if (path.endsWith("/challenge"))
      return respond({ id: "test-challenge", expires_at: Math.floor(Date.now() / 1000) + 300 });
    if (path.endsWith("/verify")) {
      verifiedCode = route.request().postDataJSON().code;
      if (verifiedCode !== "123456") {
        failures++;
        return respond({ msg: "Invalid code", code: "mfa_verification_failed" }, 422);
      }
      verified = true;
      return respond(session("aal2"));
    }
    if (path === "/rest/v1/rpc/owner_student_directory") {
      expect(route.request().headers().authorization).toContain(token("aal2").split(".")[0]);
      return verified ? respond([]) : respond({ message: "denied" }, 403);
    }
    if (path === "/rest/v1/rpc/can_delete_own_account") return respond(false);
    if (path === "/rest/v1/rpc/owner_learning_metrics")
      return respond({
        confirmed_students: 0,
        active_students: 0,
        suspended_students: 0,
        students_with_progress: 0,
        students_updated_30d: 0,
        started_records: 0,
        completed_records: 0,
        snapshot_at: "2026-11-06T12:00:00Z",
      });
    if (path === "/rest/v1/rpc/owner_account_actions") return respond([]);
    if (path === "/auth/v1/logout") return respond({});
    throw new Error(`Unexpected mocked endpoint: ${method} ${path}`);
  });
  await page.goto("/acceso/");
  await page.locator("#access-email").fill("test@example.invalid");
  await page.locator("#access-password").fill("test-only-password");
  await page.locator('#access-login button[type="submit"]').click();
  await page.locator('[data-workspace-link][href="#workspace-security"]').click();
  await expect(page.locator("#access-start-enroll")).toBeVisible();
  await expect(page.locator("#access-password")).toHaveValue("");
  await page.locator("#access-start-enroll").click();
  await expect(page.locator("#access-qr")).toHaveAttribute("src", /^data:image\/png/);
  await page.locator("#access-code").fill("000000");
  await page.locator("#access-verify button").click();
  await expect(page.locator("#access-status")).toContainText("No se pudo verificar");
  expect(failures).toBe(1);
  await page.locator("#access-code").fill("123456");
  await page.locator("#access-verify button").click();
  await expect(page.locator("#access-permission")).toContainText(
    "permiso de propietario confirmado",
  );
  await expect(page.locator("#access-qr")).not.toHaveAttribute("src");
  await expect(page.locator("#owner-status")).toContainText("cuentas consultadas");
  await expect(page.locator("#workspace-owner-link")).toBeVisible();
  await page.locator("#workspace-owner-link").click();
  await expect(page.locator("#owner-panel")).toBeVisible();
  await expect(page.locator("#workspace-owner-link")).toHaveAttribute("aria-current", "location");
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `test-results-auth/integrated-owner-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  }
  expect(verifiedCode).toBe("123456");
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("sb-"))),
  ).toEqual([]);
  expect(
    await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("sb-"))),
  ).toEqual([]);
  await page.locator("#access-logout").click();
  await expect(page.locator("#access-login")).toBeVisible();
  await expect(page.locator("#access-password")).toHaveValue("");
});

test("credenciales rechazadas no abren sesion; movil y teclado", async ({ page }) => {
  await page.route("https://*.supabase.co/**", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({
        error: "invalid_grant",
        error_description: "Invalid login credentials",
      }),
    }),
  );
  await page.goto("/acceso/");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.locator("#access-email").fill("test@example.invalid");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Olvidé mi contraseña", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#access-password")).toBeFocused();
  await page.keyboard.type("test-only-password");
  await page.keyboard.press("Enter");
  await expect(page.locator("#access-status")).toContainText("No se pudo iniciar sesión");
  await expect(page.locator("#access-session")).toBeHidden();
  await expect(page.locator("#access-password")).toHaveValue("");
});

test("MFA no convierte una cuenta normal en propietario", async ({ page }) => {
  const user = {
    id: subject,
    aud: "authenticated",
    role: "authenticated",
    email: "student@example.invalid",
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: {},
    user_metadata: {},
    factors: [{ id: "existing-factor", factor_type: "totp", status: "verified" }],
  };
  const session = (aal) => ({
    access_token: token(aal),
    refresh_token: "test-refresh",
    token_type: "bearer",
    expires_in: 3600,
    user,
  });
  await page.route("https://*.supabase.co/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const respond = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/auth/v1/token") return respond(session("aal1"));
    if (path === "/auth/v1/user") return respond(user);
    if (path === "/rest/v1/student_profiles")
      return respond({ user_id: subject, display_name: "Estudiante" });
    if (path === "/rest/v1/student_progress") return respond(null);
    if (path === "/rest/v1/rpc/can_delete_own_account") return respond(false);
    if (path.endsWith("/challenge"))
      return respond({ id: "challenge", expires_at: Math.floor(Date.now() / 1000) + 300 });
    if (path.endsWith("/verify")) return respond(session("aal2"));
    if (path === "/rest/v1/rpc/owner_student_directory")
      return respond({ code: "42501", message: "denied" }, 403);
    throw new Error(`Unexpected mocked endpoint: ${path}`);
  });
  await page.goto("/acceso/");
  await page.locator("#access-email").fill("student@example.invalid");
  await page.locator("#access-password").fill("test-only-password");
  await page.locator('#access-login button[type="submit"]').click();
  await expect(page.locator("#access-qr")).not.toHaveAttribute("src");
  await page.locator("#access-code").fill("123456");
  await page.locator("#access-verify button").click();
  await expect(page.locator("#access-permission")).toContainText(
    "No se ha confirmado acceso de propietario",
  );
  await expect(page.locator("#access-status")).not.toContainText(
    "Acceso de propietario verificado",
  );
  await page.reload();
  await expect(page.locator("#access-login")).toBeVisible();
  await expect(page.locator("#access-session")).toBeHidden();
});

test("un correo sin confirmar no abre la práctica", async ({ page }) => {
  let reads = 0;
  await page.route("https://*.supabase.co/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/auth/v1/token")
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          access_token: token("aal1"),
          refresh_token: "test-refresh",
          token_type: "bearer",
          expires_in: 3600,
          user: {
            id: subject,
            email: "unconfirmed@example.invalid",
            factors: [],
            app_metadata: {},
            user_metadata: {},
          },
        }),
      });
    if (path === "/auth/v1/logout") return route.fulfill({ status: 204 });
    reads++;
    return route.fulfill({ status: 403, body: "{}" });
  });
  await page.goto("/acceso/");
  await page.locator("#access-email").fill("unconfirmed@example.invalid");
  await page.locator("#access-password").fill("test-only-password");
  await page.locator('#access-login button[type="submit"]').click();
  await expect(page.locator("#access-status")).toContainText("correo debe estar confirmado");
  await expect(page.locator("#access-session")).toBeHidden();
  await expect(page.locator("#access-practice")).toBeHidden();
  expect(reads).toBe(0);
});
