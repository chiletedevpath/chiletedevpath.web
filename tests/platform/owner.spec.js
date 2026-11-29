import { test, expect } from "@playwright/test";

test("panel confirma cambios, conserva texto seguro y limpia datos al salir", async ({ page }) => {
  await page.goto("/acceso/");
  await page.evaluate(async () => {
    const { initOwnerPanel } = await import("/src/scripts/platform/owner-panel.js");
    let state = "active";
    const actions = [];
    window.ownerTestCalls = [];
    const client = {
      rpc: async (name, args) => {
        if (name === "owner_learning_metrics") return { error: { code: "42501" } };
        if (name === "owner_student_directory")
          return {
            data: [
              {
                user_id: "student-a",
                display_name: "<img src=x>",
                email: "a@example.invalid",
                state,
              },
            ],
          };
        if (name === "owner_account_actions") return { data: actions };
        window.ownerTestCalls.push(args);
        state = args.new_state;
        actions.push({
          target_id: "student-a",
          previous_state: args.expected_state,
          new_state: state,
          reason: args.change_reason,
          created_at: "2026-11-05",
        });
        return { error: null };
      },
    };
    window.ownerTest = initOwnerPanel(client, document);
    await window.ownerTest.activate();
    document.querySelector("#access-session").hidden = false;
    document.querySelector("#access-verified").hidden = false;
    document.querySelector("[data-platform-access]").dataset.workspaceView = "owner-panel";
  });
  await expect(page.locator("#owner-students img")).toHaveCount(0);
  await page.getByRole("button", { name: "Suspender", exact: true }).click();
  await page.locator("#owner-reason").fill("Revision controlada de cuenta");
  await page.getByRole("button", { name: "Confirmar cambio" }).click();
  await expect(page.getByRole("button", { name: "Reactivar", exact: true })).toBeVisible();
  await expect(page.locator("#owner-actions")).toContainText("Revision controlada");
  expect(await page.evaluate(() => window.ownerTestCalls.length)).toBe(1);
  await page.evaluate(() => window.ownerTest.reset());
  await expect(page.locator("#owner-panel")).toBeHidden();
  await expect(page.locator("#owner-actions")).toBeEmpty();
  await expect(page.locator("#owner-reason")).toHaveValue("");
});

test("panel no habilita cambios si falla la autorización", async ({ page }) => {
  await page.goto("/acceso/");
  await page.evaluate(async () => {
    const { initOwnerPanel } = await import("/src/scripts/platform/owner-panel.js");
    const panel = initOwnerPanel({ rpc: async () => ({ error: { code: "42501" } }) }, document);
    await panel.activate();
    document.querySelector("#access-session").hidden = false;
    document.querySelector("#access-verified").hidden = false;
    document.querySelector("[data-platform-access]").dataset.workspaceView = "owner-panel";
  });
  await expect(page.locator("#owner-status")).toContainText("No se pudo consultar");
  await expect(page.locator("#owner-students")).toBeEmpty();
  await expect(page.locator("#owner-change")).toBeHidden();
});
