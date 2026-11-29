import { test, expect } from "@playwright/test";

async function fillRegistration(page) {
  await page.goto("/acceso/?modo=registro");
  await page.locator("#registration-name").fill("Alex");
  await page.locator("#registration-email").fill("alex@example.invalid");
  await page.locator("#registration-password").fill("ejemplo-local-123");
  await page.locator("#registration-confirm").fill("ejemplo-local-123");
  await page.locator("#registration-consent").check();
}

for (const [code, status, message] of [
  ["signup_disabled", 422, "todavía está cerrado"],
  ["over_email_send_rate_limit", 429, "demasiados intentos"],
  ["hook_error", 403, "control de altas"],
  ["email_address_not_authorized", 403, "no admite esta dirección"],
]) {
  test(`registro maneja ${code} sin afirmar un alta`, async ({ page }) => {
    await page.route("https://*.supabase.co/auth/v1/signup**", (route) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify({ error_code: code, msg: "test error" }),
      }),
    );
    await fillRegistration(page);
    await page.locator("#registration-form button").click();
    await expect(page.locator("#registration-status")).toContainText(message);
    await expect(page.locator("#registration-result")).toBeHidden();
    await expect(page.locator("#registration-password")).toHaveValue("");
  });
}

test("respuesta vacía no muestra una solicitud exitosa", async ({ page }) => {
  await page.route("https://*.supabase.co/auth/v1/signup**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{}" }),
  );
  await fillRegistration(page);
  await page.locator("#registration-form button").click();
  await expect(page.locator("#registration-status")).toContainText("No se pudo completar");
  await expect(page.locator("#registration-result")).toBeHidden();
});

test("confirmación inválida limpia URL y no inicia sesión", async ({ page }) => {
  await page.goto("/acceso/confirmacion/?error=expired&error_description=private-data#token");
  await expect(page.locator("#confirmation-status")).toContainText("enlace no es válido");
  expect(page.url()).not.toMatch(/expired|private-data|token/);
  await expect(page.getByRole("link", { name: "Iniciar sesión" })).toBeVisible();
});

test("confirmación PKCE requiere correo verificado y termina sin sesión persistida", async ({
  page,
}) => {
  const subject = "00000000-0000-4000-8000-000000000099";
  const user = {
    id: subject,
    aud: "authenticated",
    email: "alex@example.invalid",
    email_confirmed_at: "2026-11-07T00:00:00Z",
    app_metadata: {},
    user_metadata: {},
  };
  let exchanged = false;
  let logout = false;
  await page.addInitScript(() =>
    localStorage.setItem(
      "cdp-registration:cdp-registration-code-verifier",
      JSON.stringify({ value: JSON.stringify("example-verifier"), expires: Date.now() + 900000 }),
    ),
  );
  await page.route("https://*.supabase.co/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    let body;
    if (path === "/auth/v1/token") {
      expect(route.request().postDataJSON().auth_code).toBe("example-code");
      exchanged = true;
      body = {
        access_token: [
          Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"),
          Buffer.from(
            JSON.stringify({
              sub: subject,
              aal: "aal1",
              aud: "authenticated",
              role: "authenticated",
              exp: Math.floor(Date.now() / 1000) + 3600,
              iat: Math.floor(Date.now() / 1000),
            }),
          ).toString("base64url"),
          "test-signature",
        ].join("."),
        refresh_token: "example-refresh",
        token_type: "bearer",
        expires_in: 3600,
        user,
      };
    } else if (path === "/auth/v1/user") body = user;
    else if (path === "/auth/v1/logout") {
      logout = true;
      body = {};
    } else throw new Error(`Unexpected endpoint: ${path}`);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/acceso/confirmacion/?code=example-code");
  await expect(page.locator("#confirmation-status")).toContainText("Correo confirmado");
  expect(exchanged).toBe(true);
  expect(logout).toBe(true);
  expect(page.url()).not.toContain("code=");
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith("cdp-registration:")),
    ),
  ).toEqual([]);
});
