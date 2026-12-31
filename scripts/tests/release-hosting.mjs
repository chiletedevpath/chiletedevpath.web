import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../../release/worker.mjs";

test("release hosting is limited to the access path, separate from the paused pilot", () => {
  const config = JSON.parse(
    readFileSync(new URL("../../release/wrangler.jsonc", import.meta.url), "utf8"),
  );
  assert.equal(config.name, "chiletedevpath-acceso");
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.routes, [
    { pattern: "chiletedevpath.com/acceso*", zone_name: "chiletedevpath.com" },
  ]);
  assert.equal(config.assets.directory, "../dist-release");
  assert.equal(config.assets.run_worker_first, true);
});

test("access HTML and nested assets receive private HTTP headers", async () => {
  for (const path of ["/acceso", "/acceso/", "/acceso/_astro/access.js", "/acceso/missing"]) {
    const response = await worker.fetch(new Request(`https://chiletedevpath.com${path}`), {
      ASSETS: {
        fetch: async () =>
          new Response("fixture", { status: path.endsWith("missing") ? 404 : 200 }),
      },
    });
    assert.equal(response.status, path.endsWith("missing") ? 404 : 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store, max-age=0");
    assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'self'/);
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  }
});

test("release worker rejects other origins, unrelated paths and credential POSTs without fetching assets", async () => {
  let calls = 0;
  const env = {
    ASSETS: {
      fetch: async () => {
        calls++;
        return new Response("fixture");
      },
    },
  };
  for (const url of [
    "https://piloto.chiletedevpath.com/acceso/",
    "http://chiletedevpath.com/acceso/",
    "https://chiletedevpath.com/",
    "https://chiletedevpath.com/accesos/",
  ])
    assert.equal((await worker.fetch(new Request(url), env)).status, 404);
  assert.equal(
    (
      await worker.fetch(
        new Request("https://chiletedevpath.com/acceso/", { method: "POST", body: "fixture" }),
        env,
      )
    ).status,
    405,
  );
  assert.equal(calls, 0);
});

test("asset failure does not produce a cacheable response", async () => {
  const response = await worker.fetch(new Request("https://chiletedevpath.com/acceso/"), {
    ASSETS: {
      fetch: async () => {
        throw new Error("offline");
      },
    },
  });
  assert.equal(response.status, 503);
  assert.match(response.headers.get("cache-control"), /no-store/);
});
