import { test } from "node:test";
import assert from "node:assert/strict";
import { validateConfig } from "../test-platform-api.mjs";

const env = {
  PUBLIC_PLATFORM_URL: "https://znsuiyxhsfiknzieevmy.supabase.co",
  PUBLIC_PLATFORM_PUBLISHABLE_KEY: "sb_publishable_test_only",
};
const credentials = {
  PLATFORM_TEST_EMAIL_A: "student-a@example.invalid",
  PLATFORM_TEST_EMAIL_B: "student-b@example.invalid",
  PLATFORM_TEST_PASSWORD_A: "fixture-only-a",
  PLATFORM_TEST_PASSWORD_B: "fixture-only-b",
};

test("solo acepta el proyecto aislado, clave publicable e identidades ficticias", () => {
  assert.equal(validateConfig(env, credentials).url, env.PUBLIC_PLATFORM_URL);
  assert.throws(() =>
    validateConfig({ ...env, PUBLIC_PLATFORM_URL: "https://production.invalid" }, credentials),
  );
  assert.throws(() =>
    validateConfig(
      { ...env, PUBLIC_PLATFORM_PUBLISHABLE_KEY: "service_role_not_allowed" },
      credentials,
    ),
  );
  assert.throws(() =>
    validateConfig(env, { ...credentials, PLATFORM_TEST_EMAIL_A: "owner@example.invalid" }),
  );
  assert.throws(() => validateConfig(env, { ...credentials, PLATFORM_TEST_PASSWORD_B: "" }));
});
