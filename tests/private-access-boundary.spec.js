import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";

test("acceso local no se publica ni se indexa", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-account-entry]")).toHaveCount(0);
  await expect(page.locator("[data-home-account]")).toHaveCount(0);
  await page.goto("/ruta/software/fundamentos/entrada-proceso-salida/");
  await expect(page.locator('a[href^="/acceso/"]')).toHaveCount(0);
  expect(existsSync(new URL("../dist/acceso/index.html", import.meta.url))).toBe(false);
  const sitemap = readFileSync(new URL("../dist/sitemap-0.xml", import.meta.url), "utf8");
  expect(sitemap).not.toContain("/acceso/");
  const sw = readFileSync(new URL("../dist/sw.js", import.meta.url), "utf8");
  const precache = JSON.parse(sw.match(/const PRECACHE_URLS = (\[[^;]+\]);/)[1]);
  expect(precache).not.toContain("/acceso/");
  expect(existsSync(new URL("../dist/acceso/confirmacion/index.html", import.meta.url))).toBe(
    false,
  );
  expect(sitemap).not.toContain("/acceso/confirmacion/");
  expect(existsSync(new URL("../dist/acceso/diseno/index.html", import.meta.url))).toBe(false);
  expect((await page.goto("/acceso/diseno/")).status()).toBe(404);
  expect((await page.goto("/acceso/confirmacion/")).status()).toBe(404);
  const response = await page.goto("/acceso/");
  expect(response.status()).toBe(404);
  for (const role of ["estudiante", "propietario"]) {
    const path = `/acceso/vista/${role}/`;
    expect(existsSync(new URL(`../dist${path}index.html`, import.meta.url))).toBe(false);
    expect(sitemap).not.toContain(path);
    expect(precache).not.toContain(path);
    expect((await page.goto(path)).status()).toBe(404);
  }
  for (const mode of ["solicitar", "restablecer"]) {
    const path = `/acceso/recuperacion/${mode}/`;
    expect(existsSync(new URL(`../dist${path}index.html`, import.meta.url))).toBe(false);
    expect(sitemap).not.toContain(path);
    expect(precache).not.toContain(path);
    expect((await page.goto(path)).status()).toBe(404);
  }
});
