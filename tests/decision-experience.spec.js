import { test, expect } from "@playwright/test";
import { validAge, evaluateAge, traceAge } from "../src/scripts/learning/decision-engine.js";

const activity = "/ruta/software/pseudocodigo/decisiones/";
test("decision fija: limites y recorrido sin interpretar codigo", () => {
  for (const value of ["", " ", "-1", "121", "18.5", "1e1", "0x12", "Infinity", "edad"]) {
    expect(validAge(value)).toBe(false);
    expect(() => evaluateAge(value)).toThrow();
  }
  for (const age of [0, 17, 18, 20, 120]) {
    expect(evaluateAge(age).allowed).toBe(age >= 18);
    expect(traceAge(age).map((step) => step.line)).toEqual([1, 2, 3, 4, age >= 18 ? 5 : 7, 9]);
  }
});

for (const prefix of ["", "/en"]) {
  test(`predice, sigue, contrasta y explica ${prefix || "es"}`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${prefix}/ruta/software/pseudocodigo/`);
    await page.locator(`a[href="${prefix}${activity}"]`).click();
    await expect(page.locator("[data-decision]")).toHaveAttribute("data-initialized", "true");
    await page.locator("#age-number").fill("17");
    await expect(page.locator("#age-range")).toHaveValue("17");
    await page.locator("[name=prediction][value=deny]").check();
    await page.locator("#begin").click();
    await expect(page.locator("#next")).toBeFocused();
    await expect(page.locator("#memory-value")).toHaveText(prefix ? "undefined" : "sin definir");
    await page.locator("#next").click();
    await expect(page.locator("#memory-value")).toHaveText(prefix ? "no value" : "sin valor");
    await page.locator("#next").click();
    await expect(page.locator("#memory-value")).toHaveText("17");
    await expect(page.locator("#condition-result")).toHaveText(
      prefix ? "Condition pending" : "Condición pendiente",
    );
    for (let i = 0; i < 3; i++) await page.locator("#next").click();
    await expect(page.locator('[data-line="5"]')).toHaveClass(/skipped/);
    await expect(page.locator('[data-branch="deny"]')).toHaveClass(/chosen/);
    await expect(page.locator("#next")).toBeDisabled();
    await page.locator("#open-compare").click();
    await expect(page.locator("#case-a-output")).toHaveText(
      prefix ? "Access restricted" : "Acceso restringido",
    );
    await page.locator("#boundary").click();
    await expect(page.locator("#case-b-age")).toHaveText("18");
    await expect(page.locator("#case-b-output")).toHaveText(
      prefix ? "Access allowed" : "Acceso permitido",
    );
    await page.locator("#boundary").click();
    await expect(page.locator("#case-b-age")).toHaveText("17");
    await page.locator("#open-explain").click();
    await expect(page.locator("#explanation")).toBeFocused();
    await page
      .locator("#explanation")
      .fill("The condition includes equality, so eighteen takes the same branch as twenty.");
    await page.locator('#reflection-form button[type="submit"]').click();
    await expect(page.locator("#reflection-status")).not.toBeEmpty();
    await page.reload();
    await expect(page.locator("#explanation")).toHaveValue("");
    await page.locator("#age-number").fill("121");
    await expect(page.locator("#age-number")).toHaveAttribute("aria-invalid", "true");
    await page.locator("[name=prediction][value=allow]").check();
    await expect(page.locator("#begin")).toBeDisabled();
    await page.locator("#age-range").fill("18");
    await expect(page.locator("#age-number")).toHaveValue("18");
    await expect(page.locator("#age-number")).not.toHaveAttribute("aria-invalid");
    await page.locator("[name=prediction][value=allow]").check();
    await page.locator("#begin").click();
    await page.locator("#play").click();
    await expect(page.locator("#play")).toHaveAttribute(
      "aria-label",
      prefix ? "Pause execution" : "Pausar ejecución",
    );
    await page.locator("#play").click();
    await page.waitForTimeout(700);
    await expect(page.locator("#step-label")).toContainText("1 / 6");
    await page.locator("#next").click();
    await page.locator("#reset").click();
    await expect(page.locator("#step-label")).toContainText("1 / 6");
    await page.locator("#new-prediction").click();
    await expect(page.locator("#age-number")).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test("composicion aprobada, ambos temas, movil y teclado", async ({ page }) => {
  await page.goto(activity);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
      await expect(page.locator(".code")).toBeVisible();
      await expect(page.locator(".trace")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `test-results/decision-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  }
  await page.locator("[name=prediction][value=allow]").focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await expect(page.locator("#begin")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#next")).toBeFocused();
  expect(
    await page
      .locator("[data-decision]")
      .evaluate((node) => node.getAnimations({ subtree: true }).length),
  ).toBe(0);
});

test("conexion entre actividades y decision offline", async ({ page, context }) => {
  await page.goto("/ruta/software/fundamentos/entrada-proceso-salida/");
  await page.locator(`.lesson-footer a[href="${activity}"]`).click();
  await expect(page.locator("[data-decision]")).toHaveAttribute("data-initialized", "true");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }),
      );
  });
  await context.setOffline(true);
  await page.reload();
  await page.locator("[name=prediction][value=allow]").check();
  await page.locator("#begin").click();
  await expect(page.locator("#step-label")).toContainText("1 / 6");
  await context.setOffline(false);
});
