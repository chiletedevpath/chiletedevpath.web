import { test, expect } from "@playwright/test";

for (const prefix of ["", "/en"]) {
  test(`modulo pseudocodigo y recursos ${prefix || "es"}`, async ({ page }) => {
    const url = `${prefix}/ruta/software/pseudocodigo/`;
    await page.goto(`${prefix}/ruta/software/`);
    await page.locator(`a[href="${url}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(page.locator(".learning-facts")).toContainText("52");
    await expect(page.locator(".learning-blocks li")).toHaveCount(7);
    const solution = page.locator(".learning-content details");
    await expect(solution.locator("a")).not.toBeVisible();
    await solution.locator("summary").click();
    await expect(solution.locator("a")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `test-results/pseudocode-${prefix ? "en" : "es"}.png`,
      fullPage: true,
    });
    await page.goto(`${prefix}/recursos/`);
    await expect(page.locator(`a[href="${url}"]`)).toBeVisible();
    await page.locator('[data-resource-filter="excel"]').click();
    await expect(page.locator(".library-entry:visible")).toHaveCount(1);
  });
}
