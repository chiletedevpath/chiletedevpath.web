import { test, expect } from "@playwright/test";

test("acceso superpuesto conserva URL, lectura y foco al cerrar desde el formulario", async ({
  page,
}) => {
  await page.goto("/ruta/software/");
  const link = page.locator('a[href="/acceso/?modulo=programacion-basica"]').first();
  await link.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await link.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(/\/ruta\/software\/$/);
  const frame = page.frameLocator("[data-access-frame]");
  await expect(frame.locator("#access-login")).toBeVisible();
  await frame.locator("#registration-tab").click();
  await expect(frame.locator("#registration-panel")).toBeVisible();
  await frame.locator("#login-tab").click();
  await frame.locator("#access-email").fill("learner@example.invalid");
  await frame.locator("#access-email").press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(link).toBeFocused();
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3);
  await link.click();
  await expect(frame.locator("#access-email")).toHaveValue("");
  await page.locator("[data-access-close]").click();
  await expect(page.locator("[data-access-frame]")).not.toHaveAttribute("src", /.+/);
});

test("superposición legible en ambos temas y tamaños", async ({ page }) => {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page.goto("/ruta/software/");
      await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
      await page.locator('a[href="/acceso/?modulo=programacion-basica"]').first().click();
      const frame = page.frameLocator("[data-access-frame]");
      await expect(frame.locator("#access-login")).toBeVisible();
      await expect(frame.locator("html")).toHaveAttribute("data-access-embedded", "true");
      await frame.locator("html").evaluate(() => document.fonts.ready);
      await expect(frame.locator("#access-status")).toBeHidden();
      await expect(frame.locator("#workspace-context")).toBeHidden();
      await expect(frame.locator('#access-login button[type="submit"]')).toBeInViewport();
      expect(await frame.locator("html").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `test-results-auth/overlay-${width}-${theme}.png` });
      await page.locator("[data-access-close]").click();
    }
  }
});
