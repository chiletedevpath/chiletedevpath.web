import { test, expect } from "@playwright/test";

test("el encabezado ofrece acceso y el hero conserva las rutas sin cuenta", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-account]")).toHaveCount(0);
  await page.locator("header [data-account-entry]").click();
  await expect(page.frameLocator("[data-access-frame]").locator("#access-login")).toBeVisible();
  await page.goto("/");
  await page.locator(".home-hero .boton-principal").click();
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
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const entry = page.locator("header");
      await expect(entry.locator("[data-account-entry]")).toBeInViewport();
      const brand = await entry.locator(".marca").boundingBox();
      const account = await entry.locator("[data-account-entry]").boundingBox();
      expect(Math.abs(brand.y + brand.height / 2 - account.y - account.height / 2)).toBeLessThan(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `test-results-auth/home-account-${width}-${theme}.png` });
    }
  }
});

for (const lang of ["es", "en"]) {
  for (const route of ["software", "excel"]) {
    test(`catálogo ${route} ${lang}: títulos visibles y acceso por cuenta`, async ({ page }) => {
      await page.goto(`${lang === "en" ? "/en" : ""}/ruta/${route}/`);
      const restricted = page.locator('[data-module-access="account"]');
      await expect(restricted).toHaveCount(route === "software" ? 10 : 7);
      for (const label of await restricted.all()) {
        const item = label.locator("..");
        await expect(item.locator('a[href^="/acceso/?modulo="]')).toHaveCount(1);
        await expect(item.locator('a[href*="github.com"]')).toHaveCount(0);
      }
      await restricted.first().locator("..").locator('a[href^="/acceso/"]').click();
      const frame = page.frameLocator("[data-access-frame]");
      await expect(frame.locator("#access-login")).toBeVisible();
      await expect(frame.locator("#workspace-context")).not.toHaveText("");
      await expect(page).toHaveURL(new RegExp(`/ruta/${route}/$`));
      await expect(page.locator("[data-access-frame]")).toHaveAttribute(
        "src",
        /\/acceso\/\?modulo=/,
      );
    });
  }
}

test("el temario privado no ofrece descargas externas en el piloto", async ({ page }) => {
  await page.goto("/ruta/software/programacion-basica/");
  await expect(page.locator(".programming-topic")).toHaveCount(15);
  await expect(page.locator('.programming-module a[href*="github.com"]')).toHaveCount(0);
  await expect(page.locator('.programming-module a[href^="/acceso/"]')).toHaveCount(16);
});
