import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_PLATFORM_URL } from "../../src/data/platform-environment.js";
import { checkCandidateAuth } from "../check-candidate-auth.mjs";

const env = {
  CDP_CANDIDATE_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
  CDP_CANDIDATE_PUBLISHABLE_KEY: "sb_publishable_fixture",
};
const settings = { disable_signup: true, external: { anonymous_users: false, email: true } };

test("candidate preflight refuses the pilot before making a request", async () => {
  await assert.rejects(
    checkCandidateAuth({ ...env, CDP_CANDIDATE_SUPABASE_URL: TEST_PLATFORM_URL }, () =>
      assert.fail("must not contact the pilot"),
    ),
    /distinto del piloto/,
  );
});

test("candidate preflight requires explicit server settings", async () => {
  await checkCandidateAuth(env, () => Response.json(settings));
  await assert.rejects(
    checkCandidateAuth(env, () => Response.json({ ...settings, disable_signup: false })),
    /registro publico/,
  );
  await assert.rejects(
    checkCandidateAuth(env, () => Response.json({ ...settings, external: { email: true } })),
    /usuarios anonimos/,
  );
});
