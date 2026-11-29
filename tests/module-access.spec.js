import { test, expect } from "@playwright/test";
import { getLearningPaths } from "../src/data/ruta.js";

test("política por ID, independiente del idioma y del orden", () => {
  const openIds = new Set([
    "fundamentos",
    "pseudocodigo",
    "excel-entorno-datos",
    "excel-formato-presentacion",
    "excel-formulas-referencias",
  ]);
  for (const lang of ["es", "en"]) {
    const modules = getLearningPaths(lang).flatMap((path) => path.modules);
    expect(
      modules
        .filter((module) => module.access === "public")
        .map((module) => module.id)
        .sort(),
    ).toEqual([...openIds].sort());
    for (const module of modules) {
      expect(module.access).toBe(openIds.has(module.id) ? "public" : "account");
    }
    expect(modules.filter((module) => module.access === "account")).toHaveLength(17);
  }
});

for (const lang of ["es", "en"]) {
  for (const route of ["software", "excel"]) {
    test(`etiquetas ${route} ${lang} sin bloquear enlaces`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${lang === "en" ? "/en" : ""}/ruta/${route}/`);
      const open = page.locator('[data-module-access="public"]');
      const account = page.locator('[data-module-access="account"]');
      await expect(open).toHaveCount(route === "software" ? 2 : 3);
      await expect(account).toHaveCount(route === "software" ? 10 : 7);
      await expect(open.first()).toHaveText(lang === "en" ? "Open access" : "Acceso libre");
      await expect(account.first()).toHaveText(
        lang === "en" ? "Account required" : "Requiere cuenta",
      );
      await expect(page.locator(".access-policy-note")).toContainText(
        lang === "en" ? "not active yet" : "no están activas",
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `test-results/module-access-${route}-${lang}.png`,
        fullPage: true,
      });
      await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
      await expect(account.first()).toBeVisible();
    });
  }
  test(`directorio ${lang} mantiene el índice completo`, async ({ page }) => {
    await page.goto(`${lang === "en" ? "/en" : ""}/ruta/`);
    const details = page.locator(".route-details");
    for (const item of await details.all()) await item.evaluate((element) => (element.open = true));
    await expect(page.locator('[data-module-access="public"]')).toHaveCount(5);
    await expect(page.locator('[data-module-access="account"]')).toHaveCount(17);
    await expect(
      page.locator('[data-module-access="account"]').first().locator("..").getByRole("link"),
    ).toHaveAttribute("href", /.+/);
  });
}
