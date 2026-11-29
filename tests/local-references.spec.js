import { test, expect } from "@playwright/test";
import { readdirSync, existsSync } from "node:fs";
import { resolve, relative, sep } from "node:path";

test("paginas generadas sin referencias locales rotas", async ({ page }) => {
  test.setTimeout(120000);
  const root = resolve("dist");
  const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith(".html"));
  const missing = new Set();
  for (const file of files) {
    const route =
      "/" +
      file
        .split(sep)
        .join("/")
        .replace(/index\.html$/, "");
    if (route.includes("/comunidad/")) continue;
    await page.goto(route, { waitUntil: "domcontentloaded" });
    const references = await page
      .locator("a[href], img[src], script[src], link[rel=stylesheet]")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("href") || node.getAttribute("src")),
      );
    for (const reference of references) {
      if (!reference || /^(https?:|mailto:|tel:|data:|javascript:|#)/.test(reference)) continue;
      const url = new URL(reference, "https://local.test" + route);
      const path = resolve(root, "." + decodeURIComponent(url.pathname));
      if (relative(root, path).startsWith("..")) {
        missing.add(reference);
        continue;
      }
      if (!existsSync(path) && !existsSync(resolve(path, "index.html")))
        missing.add(`${route} -> ${reference}`);
    }
  }
  expect([...missing]).toEqual([]);
});
