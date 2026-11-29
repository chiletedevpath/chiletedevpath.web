import { test, expect } from "@playwright/test";

test("diseño de acceso: estados y formularios sin servicios remotos", async ({ page }) => {
  const remote = [];
  page.on("request", (request) => {
    if (!new URL(request.url()).hostname.match(/^(127\.0\.0\.1|localhost)$/))
      remote.push(request.url());
  });
  await page.goto("/acceso/diseno/");
  await expect(page.getByRole("heading", { name: "Qué bueno verte de nuevo." })).toBeVisible();
  await page.locator("#design-email").fill("alex@example.invalid");
  await page.locator("#design-password").fill("ejemplo-local-123");
  await page.getByRole("button", { name: "Mostrar contraseña", exact: true }).click();
  await expect(page.locator("#design-password")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Entrar a mi espacio" }).click();
  await expect(page.getByRole("status")).toContainText("no se inició ninguna sesión");
  await expect(page.locator("#design-password")).toHaveValue("");
  await page.getByRole("tab", { name: "Crear cuenta" }).click();
  await page.locator("#design-name").fill("Alex");
  await page.locator("#design-register-email").fill("alex@example.invalid");
  await page.locator("#design-new-password").fill("ejemplo-local-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page.locator("#design-feedback")).toBeVisible();
  await expect(page.locator("#design-feedback")).toContainText("no envía correos");
  await page.getByRole("button", { name: "Volver al acceso" }).click();
  await page.getByRole("link", { name: "¿La olvidaste?" }).click();
  await expect(page.locator("#design-recovery")).toBeVisible();
  await page.getByRole("button", { name: "Volver a iniciar sesión" }).click();
  await page.getByRole("tab", { name: "Iniciar sesión" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Crear cuenta" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Continuar sin cuenta" })).toHaveAttribute(
    "href",
    "/ruta/",
  );
  expect(remote).toEqual([]);
});

for (const theme of ["light", "dark"]) {
  for (const width of [1440, 390, 320]) {
    test(`diseño ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 960 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/acceso/diseno/");
      await page.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await expect(page.getByRole("button", { name: "Entrar a mi espacio" })).toBeVisible();
      await page.screenshot({
        path: `test-results-auth/design-${theme}-${width}.png`,
        fullPage: true,
      });
    });
  }
}
