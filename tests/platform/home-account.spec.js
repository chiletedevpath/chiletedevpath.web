import { test, expect } from "@playwright/test";

test("Inicio ofrece acceso, registro local y recorrido sin cuenta", async ({ page }) => {
  await page.goto("/");
  const entry = page.locator("[data-home-account]");
  await entry.getByRole("link", { name: "Crear cuenta" }).click();
  await expect(page.locator("#registration-panel")).toBeVisible();
  await page.goto("/");
  await entry.getByRole("link", { name: "Iniciar sesión" }).click();
  await expect(page.locator("#access-login")).toBeVisible();
  await page.goto("/");
  await entry.getByRole("link", { name: "Continuar sin cuenta" }).click();
  await expect(page).toHaveURL(/\/#rutas$/);
});

test("entrada de Inicio legible en ambos temas y tamaños", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, theme);
      const entry = page.locator("[data-home-account]");
      await entry.scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await entry.screenshot({ path: `test-results-auth/home-account-${width}-${theme}.png` });
    }
  }
});
