import { test, expect } from "@playwright/test";
import { evaluateGrades, traceGrades } from "../src/scripts/learning/fundamentals-engine.js";

const path = "/ruta/software/fundamentos/entrada-proceso-salida/";
test("motor: limites, precision y datos invalidos", () => {
  for (const [values, kind] of [
    [["12", "14", "10"], "pass"],
    [["11", "11", "11"], "pass"],
    [["10.99", "11", "11"], "fail"],
    [["0", "0", "0"], "fail"],
    [["20", "20", "20"], "pass"],
    [["12", "", "10"], "invalid"],
    [["-1", "11", "11"], "invalid"],
    [["21", "11", "11"], "invalid"],
    [["1e1", "11", "11"], "invalid"],
    [["11.001", "11", "11"], "invalid"],
  ])
    expect(evaluateGrades(values).kind).toBe(kind);
  expect(evaluateGrades(["10,99", "11", "11"]).kind).toBe("fail");
  expect(traceGrades(["12", "", "10"]).some((step) => step.operation)).toBe(false);
  expect(traceGrades(["11", "11", "11"])).toHaveLength(7);
});

for (const prefix of ["", "/en"]) {
  test(`recorrido integrado ${prefix || "es"}`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${prefix}/ruta/software/fundamentos/`);
    await page.locator(`a[href="${prefix}${path}"]`).click();
    await expect(page.locator("[data-fundamentals]")).toHaveAttribute("data-initialized", "true");
    await expect(page.locator("#begin")).toBeDisabled();
    await page.locator("[name=prediction][value=pass]").check();
    await page.locator("#begin").click();
    await expect(page.locator("#next")).toBeFocused();
    await expect(page.locator("#output-value")).toHaveText(
      prefix ? "No conclusion yet" : "Todavía no hay una conclusión",
    );
    for (let i = 0; i < 6; i++) await page.locator("#next").click();
    await expect(page.locator("#output-value")).toHaveText(prefix ? "Pass" : "Aprueba");
    await page.locator("#open-compare").click();
    await page.locator('[data-case="invalid"]').click();
    await expect(page.locator("#case-b-output")).toHaveText(
      prefix ? "Check data" : "Revisar datos",
    );
    await page.locator("#open-explain").click();
    await page
      .locator("#explanation")
      .fill("I distinguished the inputs from the rules and checked missing values.");
    await page.locator('#reflection-form button[type="submit"]').click();
    await expect(page.locator("#reflection-status")).not.toBeEmpty();
    await page.reload();
    await expect(page.locator("#explanation")).toHaveValue("");
    await page.locator("#grade-2").fill("");
    await page.locator("[name=prediction][value=invalid]").check();
    await page.locator("#begin").click();
    for (let i = 0; i < 4; i++) await page.locator("#next").click();
    await expect(page.locator("#grade-2")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#calculation")).toContainText(
      prefix ? "correct the data" : "corrige primero",
    );
    await page.locator("#reset").click();
    await expect(page.locator("#grade-2")).not.toHaveAttribute("aria-invalid");
    await page.locator("#play").click();
    await expect(page.locator("#play")).toHaveAttribute(
      "aria-label",
      prefix ? "Pause playback" : "Pausar reproducción",
    );
    await page.locator("#play").click();
    await page.waitForTimeout(700);
    await expect(page.locator("#step-label")).toContainText("1 / 5");
    await page.locator("#new-prediction").click();
    await expect(page.locator("#grade-1")).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test("composicion, temas, teclado y movil con movimiento reducido", async ({ page }) => {
  await page.goto(path);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await expect(page.locator(".reasoning")).toBeVisible();
      await expect(page.locator(".trace")).toBeVisible();
      expect(
        await page
          .locator(".reasoning h2")
          .first()
          .evaluate((node) => parseFloat(getComputedStyle(node).fontSize)),
      ).toBeLessThanOrEqual(14);
      await page.screenshot({
        path: `test-results/fundamentals-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  }
  await page.locator("[name=prediction][value=pass]").focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await expect(page.locator("#begin")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#next")).toBeFocused();
  expect(
    await page
      .locator("[data-fundamentals]")
      .evaluate((node) => node.getAnimations({ subtree: true }).length),
  ).toBe(0);
});

test("actividad disponible offline despues de instalar el precache", async ({ page, context }) => {
  await page.goto(path);
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }),
      );
    return registration.active?.state;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("[data-fundamentals]")).toHaveAttribute("data-initialized", "true");
  await page.locator("[name=prediction][value=pass]").check();
  await page.locator("#begin").click();
  await expect(page.locator("#step-label")).toContainText("1 / 7");
  await context.setOffline(false);
});
