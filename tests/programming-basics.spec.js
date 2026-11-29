import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { programmingTopics, programmingLevels } from "../src/data/programming-basics.js";

test("catalogo vinculado a temas reales, sin duplicados", () => {
  expect(programmingTopics).toHaveLength(15);
  expect(new Set(programmingTopics.map((topic) => topic.id)).size).toBe(15);
  for (const topic of programmingTopics) {
    const source = new URL(
      `../../aprendizaje/02-programacion-basica/${topic.id}/`,
      import.meta.url,
    );
    // The website can be built independently; source verification is available in the ecosystem workspace.
    if (existsSync(fileURLToPath(new URL("../../aprendizaje/", import.meta.url)))) {
      expect(existsSync(new URL("README.md", source))).toBe(true);
      for (const code of ["java", "scala"])
        for (const folder of ["ejemplos", "practicas", "soluciones"])
          expect(existsSync(new URL(`${code}/${folder}/`, source))).toBe(true);
      for (const code of topic.complementary)
        expect(existsSync(new URL(`${code}/`, source))).toBe(true);
    }
    expect(
      programmingLevels.filter((level) => topic.number >= level.start && topic.number <= level.end),
    ).toHaveLength(1);
  }
});

for (const prefix of ["", "/en"]) {
  test(`modulo progresivo ${prefix || "es"}`, async ({ page }) => {
    const url = `${prefix}/ruta/software/programacion-basica/`;
    await page.goto(`${prefix}/ruta/software/`);
    await page.locator(`a[href="${url}"]`).first().click();
    await expect(page.locator(".programming-topic")).toHaveCount(15);
    await expect(page.locator(".programming-level")).toHaveCount(4);
    const first = page.locator(".programming-topic").first();
    await first.locator(":scope > summary").focus();
    await page.keyboard.press("Enter");
    await expect(first.locator(".topic-content")).toBeVisible();
    await expect(first.locator(".topic-solution a").first()).not.toBeVisible();
    await first.locator(".topic-solution summary").first().click();
    await expect(first.locator(".topic-solution a").first()).toBeVisible();
    await expect(first.locator(".topic-complementary")).toHaveCount(0);
    const functions = page.locator(".programming-topic").nth(5);
    await functions.locator(":scope > summary").click();
    await expect(functions.locator(".topic-complementary a")).toHaveCount(2);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ["light", "dark"]) {
        await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      }
    }
    await page.screenshot({
      path: `test-results/programming-basics-${prefix ? "en" : "es"}.png`,
      fullPage: true,
    });
    await page.goto(`${prefix}/ruta/software/pseudocodigo/decisiones/`);
    await page.locator(`.lesson-footer a[href="${url}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
  });
}
