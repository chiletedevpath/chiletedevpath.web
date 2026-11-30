import { test, expect } from "@playwright/test";

for (const success of [true, false])
  test(`eliminación solo limpia tras confirmación: ${success}`, async ({ page }) => {
    await page.goto("/acceso/");
    await page.evaluate(async (success) => {
      const { initAccountDeletion } = await import("/src/scripts/platform/account-deletion.js");
      window.deletionDone = false;
      const client = {
        rpc: async () => ({ data: true }),
        functions: {
          invoke: async () =>
            success ? { data: { code: "DELETED" } } : { error: { message: "unavailable" } },
        },
      };
      const panel = initAccountDeletion(client, document, async () => {
        window.deletionDone = true;
        panel.reset();
      });
      await panel.activate();
      document.querySelector("#access-session").hidden = false;
      document.querySelector("#access-verified").hidden = false;
      document.querySelector("[data-platform-access]").dataset.workspaceView = "workspace-security";
    }, success);
    await page.locator(".account-danger summary").click();
    await page.locator("#deletion-confirmation").fill("ELIMINAR");
    await page.locator("#deletion-form button").click();
    if (success) await expect(page.locator("#account-deletion")).toBeHidden();
    else await expect(page.locator("#deletion-status")).toContainText("no confirmada");
    expect(await page.evaluate(() => window.deletionDone)).toBe(success);
  });
