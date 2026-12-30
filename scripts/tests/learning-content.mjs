import test from "node:test";
import assert from "node:assert/strict";
import { createContentHandler } from "../../supabase/functions/learning-content/handler.js";

const origin = "http://127.0.0.1:4401";

test("candidate content rejects the pilot project before any remote request", async () => {
  let calls = 0;
  const handler = createContentHandler({
    url: "https://znsuiyxhsfiknzieevmy.supabase.co",
    expectedUrl: "https://bpkjqxsvvhawfraliooh.supabase.co",
    publicKey: "sb_publishable_fixture",
    origins: [origin],
    request: async () => {
      calls++;
      throw new Error("Must not contact pilot");
    },
  });
  const response = await handler(
    new Request("https://example.invalid/?activity=programming-variables", {
      headers: { origin, authorization: "Bearer fixture" },
    }),
  );
  assert.equal(response.status, 503);
  assert.equal(calls, 0);
});
const row = {
  activity_id: "programming-variables",
  version: 1,
  language: "es",
  module_id: "programacion-basica",
  body: { title: "Private test content" },
};
const makeRequest = (headers = {}, query = "activity=programming-variables") =>
  new Request(`https://example.invalid/learning-content?${query}`, {
    headers: { origin, authorization: "Bearer student-token", ...headers },
  });
function setup({ verified = true, rows = [row], error = false, origins = [origin] } = {}) {
  const calls = [];
  const handler = createContentHandler({
    url: "https://znsuiyxhsfiknzieevmy.supabase.co",
    publicKey: "sb_publishable_test",
    origins,
    request: async (url, options) => {
      calls.push({ url, options });
      if (error) throw new Error("network");
      return url.endsWith("/auth/v1/user")
        ? Response.json(verified ? { id: "student-a", email_confirmed_at: "2026-01-01" } : {}, {
            status: verified ? 200 : 401,
          })
        : Response.json(rows);
    },
  });
  return { handler, calls };
}
test("content requires a validated session and forwards student authority, never admin", async () => {
  const { handler, calls } = setup();
  const response = await handler(makeRequest());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), row);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(calls.length, 2);
  assert.ok(calls.every(({ options }) => options.headers.Authorization === "Bearer student-token"));
  assert.match(calls[1].url, /activity_id=eq.programming-variables/);
});
test("anonymous, expired and unapproved origins never receive content", async () => {
  for (const headers of [{ authorization: "" }, { origin: "https://evil.invalid" }]) {
    const { handler, calls } = setup();
    assert.notEqual((await handler(makeRequest(headers))).status, 200);
    assert.equal(calls.length, 0);
  }
  const { handler, calls } = setup({ verified: false });
  assert.equal((await handler(makeRequest())).status, 401);
  assert.equal(calls.length, 1);
});

test("pilot CORS uses exact origins and still requires authentication", async () => {
  const pilot = "https://piloto.chiletedevpath.com";
  const origins = [origin, pilot];
  const { handler } = setup({ origins });
  const response = await handler(makeRequest({ origin: pilot }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), pilot);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const unauthenticated = await handler(makeRequest({ origin: pilot, authorization: "" }));
  assert.equal(unauthenticated.status, 401);
  for (const denied of [
    "http://piloto.chiletedevpath.com",
    `${pilot}.evil.invalid`,
    "https://chiletedevpath.com",
  ]) {
    const blocked = setup({ origins });
    assert.equal((await blocked.handler(makeRequest({ origin: denied }))).status, 403);
    assert.equal(blocked.calls.length, 0);
  }
});
test("RLS denial, missing content and malformed requests fail closed", async () => {
  assert.equal((await setup({ rows: [] }).handler(makeRequest())).status, 404);
  assert.equal(
    (await setup({ rows: [{ ...row, version: 2 }] }).handler(makeRequest())).status,
    503,
  );
  assert.equal((await setup({ error: true }).handler(makeRequest())).status, 503);
  const { handler, calls } = setup();
  assert.equal((await handler(makeRequest({}, "activity=../secret&lang=es"))).status, 400);
  assert.equal(calls.length, 0);
});
