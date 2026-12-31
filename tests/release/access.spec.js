import { test, expect } from "@playwright/test";
import { existsSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";

for (const width of [390, 1440]) {
  test(`release integrates the login overlay without public signup at ${width}px`, async ({
    page,
  }) => {
    const root = resolve("dist-release");
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    // Serve the real compiled artifact under its intended origin, with no remote requests.
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "https://chiletedevpath.com") return route.abort();
      let path = resolve(root, `.${decodeURIComponent(url.pathname)}`);
      if (!path.startsWith(root + sep) && path !== root)
        return route.fulfill({ status: 404, body: "Not found" });
      if (existsSync(path) && statSync(path).isDirectory()) path = resolve(path, "index.html");
      if (!existsSync(path)) return route.fulfill({ status: 404, body: "Not found" });
      return route.fulfill({ path });
    });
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
