import { test } from "node:test";
import assert from "node:assert/strict";
import { runSessionRevocation } from "../test-platform-sessions.mjs";

const config = { url: "https://znsuiyxhsfiknzieevmy.supabase.co", key: "sb_publishable_fixture" };
const credentials = {
  PLATFORM_TEST_EMAIL_A: "student-a@example.invalid",
  PLATFORM_TEST_PASSWORD_A: "fixture-only-a",
  PLATFORM_TEST_EMAIL_B: "student-b@example.invalid",
  PLATFORM_TEST_PASSWORD_B: "fixture-only-b",
};
function setup({ failure = null } = {}) {
  const logouts = [];
  let created = 0;
  const makeClient = () => {
    const index = created++;
    let identity;
    let active = false;
    const person = () => ({
      id: identity,
      email: credentials[`PLATFORM_TEST_EMAIL_${identity}`],
      email_confirmed_at: "2026-01-01",
    });
    return {
      auth: {
        async signInWithPassword({ email }) {
          identity = email === credentials.PLATFORM_TEST_EMAIL_A ? "A" : "B";
          active = true;
          return { data: { session: { user: person() } }, error: null };
        },
        async getUser() {
          return { data: { user: person() }, error: null };
        },
        async signOut({ scope }) {
          logouts.push({ index, scope });
          active = false;
          return { error: null };
        },
        async refreshSession() {
          if (index === 1)
            return {
              data: { session: null },
              error: failure || { status: 400, code: "refresh_token_not_found" },
            };
          return { data: { session: { user: person() } }, error: null };
        },
        async getSession() {
          return { data: { session: active ? { user: person() } : null }, error: null };
        },
        stopAutoRefresh() {},
      },
    };
  };
  return { makeClient, logouts };
}
test("revoca A, conserva B y limpia clientes al terminar", async () => {
  const fixture = setup();
  const reports = [];
  await runSessionRevocation(config, credentials, {
    makeClient: fixture.makeClient,
    report: (x) => reports.push(x),
  });
  assert.deepEqual(
    fixture.logouts.filter((x) => x.scope === "global"),
    [{ index: 0, scope: "global" }],
  );
  assert.equal(fixture.logouts.filter((x) => x.scope === "local").length, 4);
  assert.equal(reports.filter((x) => x.startsWith("PASS:")).length, 5);
});
for (const failure of [
  { status: 0, code: "network_error" },
  { status: 503, code: "service_unavailable" },
  { status: 400, code: "unexpected" },
]) {
  test(`no confunde un error ${failure.code} con revocación`, async () => {
    const fixture = setup({ failure });
    await assert.rejects(
      runSessionRevocation(config, credentials, {
        makeClient: fixture.makeClient,
        report: () => {},
      }),
      /rechazo de renovación/,
    );
    assert.equal(fixture.logouts.filter((x) => x.scope === "local").length, 3);
  });
}
