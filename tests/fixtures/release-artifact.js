import { existsSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";

export async function serveReleaseArtifact(page) {
  const root = resolve("dist-release");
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
}
