import { test, expect } from "@playwright/test";

test("registro valida y solicita confirmación solo al proyecto de pruebas", async ({ page }) => {
  const remote = [];
  await page.route("https://*.supabase.co/auth/v1/signup**", async (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.data).toEqual({ display_name: "Alex" });
    expect(payload.code_challenge_method).toBe("s256");
    expect(new URL(route.request().url()).searchParams.get("redirect_to")).toBe(
      "http://127.0.0.1:4401/acceso/confirmacion/",
    );
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "test-student",
        aud: "authenticated",
        email: "alex@example.invalid",
        identities: [],
      }),
    });
  });
  page.on("request", (request) => {
    if (request.url().includes("supabase.co")) remote.push(request.url());
  });
  await page.goto("/acceso/?modo=registro");
  await expect(page.locator("#access-entry-title")).toHaveText("Haz tuyo este camino.");
  await expect(page.locator("#registration-panel")).toBeVisible();
  await expect(page.locator("#login-panel")).toBeHidden();
  await page.locator("#registration-name").fill("Alex");
  await page.locator("#registration-email").fill("alex@example.invalid");
  await page.locator("#registration-password").fill("ejemplo-local-123");
  await page.locator("#registration-confirm").fill("no-coincide-123");
  await page.locator("#registration-consent").check();
  await page.locator("#registration-form button").click();
  await expect(page.locator("#registration-status")).toContainText("no coinciden");
  await page.locator("#registration-confirm").fill("ejemplo-local-123");
  await page.locator("#registration-form button").click();
  await expect(page.locator("#registration-result")).toContainText(
    "Todavía no has iniciado sesión",
  );
  await expect(page.locator("#registration-password")).toHaveValue("");
  expect(remote).toHaveLength(1);
  expect(remote[0]).toContain("/auth/v1/signup");
  await page.locator("#registration-again").click();
  await page.locator("#registration-tab").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#login-tab")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#access-entry-title")).toHaveText("Qué bueno verte de nuevo.");
  await page.locator("#access-password").fill("ejemplo-local-123");
  await page.getByRole("button", { name: "Mostrar contraseña", exact: true }).click();
  await expect(page.locator("#access-password")).toHaveAttribute("type", "text");
  await page.locator("#registration-tab").click();
  await expect(page.locator("#access-password")).toHaveValue("");
  await expect(page.locator("#access-password")).toHaveAttribute("type", "password");
  await page.getByRole("link", { name: "Continuar sin cuenta" }).click();
  await expect(page).toHaveURL(/\/ruta\/$/);
});

test("espacio local permite perfil, navegación y administración sin tocar cuentas", async ({
  page,
}) => {
  const remote = [];
  page.on("request", (request) => {
    if (request.url().includes("supabase.co")) remote.push(request.url());
  });
  await page.goto("/acceso/vista/estudiante/");
  await expect(page.locator('[data-view="admin"]')).toHaveCount(0);
  await page.locator('[data-view="profile"]').click();
  await page.locator("#preview-name").fill("Sam");
  await page.locator("#preview-profile button").click();
  await page.locator('[data-view="learning"]').click();
  await expect(page.locator("[data-preview-name]")).toHaveText("Sam");
  await page.goto("/acceso/vista/propietario/");
  await page.locator('[data-view="admin"]').click();
  await page.locator("#preview-student-search").fill("Lucía");
  await expect(page.locator("[data-student]:visible")).toHaveCount(1);
  await page.locator("[data-student]:visible button").click();
  await expect(page.locator("#preview-admin-status")).toContainText(
    "No se modificó ninguna cuenta real",
  );
  await expect(page.locator("#preview-action-log")).toContainText("Lucía");
  expect(remote).toEqual([]);
});

test("interfaces locales en móvil, escritorio y ambos temas", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [name, path] of [
    ["acceso", "/acceso/"],
    ["registro", "/acceso/?modo=registro"],
    ["estudiante", "/acceso/vista/estudiante/"],
    ["propietario", "/acceso/vista/propietario/"],
  ]) {
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      if (name === "propietario") await page.locator('[data-view="admin"]').click();
      for (const theme of ["light", "dark"]) {
        await page.evaluate((theme) => {
          document.documentElement.dataset.theme = theme;
        }, theme);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: `test-results-auth/interface-${name}-${width}-${theme}.png`,
          fullPage: true,
        });
      }
    }
  }
});
