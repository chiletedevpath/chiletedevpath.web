import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("pilot deployment has no route or asset directory shared with production", () => {
  const config = JSON.parse(
    readFileSync(new URL("../../pilot/wrangler.jsonc", import.meta.url), "utf8"),
  );
  assert.equal(config.name, "chiletedevpath-piloto");
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.routes, [{ pattern: "piloto.chiletedevpath.com", custom_domain: true }]);
  assert.equal(config.assets.directory, "../dist-pilot");
  assert.equal(config.assets.not_found_handling, "404-page");
});

test("pilot HTTP rules prohibit indexing and account-page caching", () => {
  const rules = readFileSync(new URL("../../pilot/_headers", import.meta.url), "utf8");
  assert.match(rules, /X-Robots-Tag: noindex, nofollow, noarchive/);
  for (const path of ["/acceso", "/acceso/*"])
    assert.ok(rules.includes(`${path}\n  Cache-Control: private, no-store, max-age=0`));
  assert.match(rules, /X-Content-Type-Options: nosniff/);
  assert.match(rules, /Referrer-Policy: no-referrer/);
  assert.match(rules, /X-Frame-Options: SAMEORIGIN/);
  assert.match(rules, /Content-Security-Policy: frame-ancestors 'self'/);
});
