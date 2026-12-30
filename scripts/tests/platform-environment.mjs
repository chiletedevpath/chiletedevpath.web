import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PILOT_ORIGIN,
  TEST_PLATFORM_URL,
  CANDIDATE_PLATFORM_URL,
  CANDIDATE_ORIGIN,
  platformEnabled,
  platformOriginAllowed,
} from "../../src/data/platform-environment.js";

const pilot = {
  DEV: false,
  PUBLIC_PLATFORM_PILOT: "true",
  PUBLIC_PLATFORM_PILOT_ORIGIN: PILOT_ORIGIN,
  PUBLIC_PLATFORM_URL: TEST_PLATFORM_URL,
  PUBLIC_PLATFORM_PUBLISHABLE_KEY: "sb_publishable_fixture",
};

test("candidate is isolated, local only and never enables registration", () => {
  const candidate = {
    DEV: true,
    PUBLIC_PLATFORM_CANDIDATE: "true",
    PUBLIC_PLATFORM_URL: CANDIDATE_PLATFORM_URL,
    PUBLIC_PLATFORM_PUBLISHABLE_KEY: "sb_publishable_fixture",
  };
  assert.equal(platformEnabled(candidate), true);
  assert.equal(platformOriginAllowed(CANDIDATE_ORIGIN, candidate), true);
  assert.equal(platformOriginAllowed(CANDIDATE_ORIGIN, candidate, true), false);
  assert.equal(platformOriginAllowed(PILOT_ORIGIN, candidate), false);
  assert.equal(platformOriginAllowed("http://127.0.0.1:4401", candidate), false);
  assert.equal(platformOriginAllowed(CANDIDATE_ORIGIN, { ...candidate, DEV: false }), false);
  assert.throws(() => platformEnabled({ ...candidate, PUBLIC_PLATFORM_URL: TEST_PLATFORM_URL }));
  assert.throws(() => platformEnabled({ ...candidate, PUBLIC_PLATFORM_PILOT: "true" }));
});

test("public build remains disabled; local development stays local", () => {
  assert.equal(platformEnabled({ DEV: false }), false);
  assert.equal(platformEnabled({ DEV: true }), true);
  assert.equal(platformOriginAllowed(PILOT_ORIGIN, { DEV: true }), false);
  assert.equal(platformOriginAllowed("http://127.0.0.1:4401", { DEV: true }, true), true);
  assert.equal(platformOriginAllowed("http://127.0.0.1:4402", { DEV: true }, true), false);
});

test("pilot accepts only the exact HTTPS origin and isolated project", () => {
  assert.equal(platformEnabled(pilot), true);
  assert.equal(platformOriginAllowed(PILOT_ORIGIN, pilot, true), true);
  for (const origin of [
    "https://chiletedevpath.com",
    "http://piloto.chiletedevpath.com",
    "https://piloto.chiletedevpath.com.evil.invalid",
    "http://127.0.0.1:4401",
  ])
    assert.equal(platformOriginAllowed(origin, pilot), false);
  for (const replacement of [
    { PUBLIC_PLATFORM_PILOT_ORIGIN: "https://evil.invalid" },
    { PUBLIC_PLATFORM_URL: "https://other.supabase.co" },
    { PUBLIC_PLATFORM_PUBLISHABLE_KEY: "service_role_fixture" },
  ])
    assert.throws(() => platformEnabled({ ...pilot, ...replacement }));
});
