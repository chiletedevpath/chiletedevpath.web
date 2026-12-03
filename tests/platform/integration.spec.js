import { test, expect } from "@playwright/test";

test("navegación local permite entrar desde inicio ES y EN", async ({ page }) => {
  for (const path of ["/", "/en/"]) {
    await page.goto(path);
    await page.locator("[data-account-entry]").click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.frameLocator("[data-access-frame]").locator("#access-login")).toBeVisible();
  }
});

test("contexto de actividad no acepta redirecciones externas", async ({ page }) => {
  await page.goto("/acceso/?actividad=https://evil.invalid&returnTo=https://evil.invalid");
  await expect(page.locator("#workspace-context")).toBeHidden();
  await expect(page).toHaveURL(/127\.0\.0\.1/);
  await expect(page.locator("#access-login")).toBeVisible();
});
