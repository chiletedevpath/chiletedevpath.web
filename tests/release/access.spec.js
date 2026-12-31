import { test, expect } from "@playwright/test";
import { serveReleaseArtifact } from "../fixtures/release-artifact.js";

for (const width of [390, 1440]) {
  test(`release integrates the login overlay without public signup at ${width}px`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    // Serve the real compiled artifact under its intended origin, with no remote requests.
    await serveReleaseArtifact(page);
    await page.goto("https://chiletedevpath.com/");
    await page.locator("[data-account-entry]").click();
    await expect(page).toHaveURL("https://chiletedevpath.com/");
    const dialog = page.locator("[data-access-overlay]");
    await expect(dialog).toBeVisible();
    const frame = page.frameLocator("[data-access-frame]");
    await expect(frame.locator("#access-login")).toBeVisible();
    await expect(frame.locator("#registration-form")).toHaveCount(0);
    await expect(frame.getByRole("button", { name: "Enviar código", exact: true })).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `test-results-auth/release-${width}.png` });
    await page.locator("[data-access-close]").click();
    await expect(dialog).not.toBeVisible();
    expect(errors).toEqual([]);
  });
}
