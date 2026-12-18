import test from "node:test";
import assert from "node:assert/strict";
import { createDeleteHandler } from "../../supabase/functions/delete-account/handler.js";

const url = "https://znsuiyxhsfiknzieevmy.supabase.co";
const origin = "http://127.0.0.1:4401";
function fixture({
  age = 0,
  factors = [],
  aal = "aal1",
  eligible = true,
  verified = true,
  deletionOK = true,
} = {}) {
  const calls = [];
  const claims = {
    sub: "test-user",
    aal,
    amr: [
      { method: "password", timestamp: 1000 - age },
      { method: "totp", timestamp: 1000 - age },
    ],
  };
  const token = `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;
  const handler = createDeleteHandler({
    url,
    serviceKey: "server-only",
    origins: [origin],
    now: () => 1000000,
    request: async (path, init) => {
      calls.push({ path, method: init.method });
      if (path.endsWith("/user"))
        return Response.json(
          { id: "test-user", email_confirmed_at: "date" },
          { status: verified ? 200 : 401 },
        );
      if (path.endsWith("/factors")) return Response.json(factors);
      if (path.endsWith("can_delete_own_account")) return Response.json(eligible);
      return Response.json({}, { status: deletionOK ? 200 : 500 });
    },
  });
  const run = (extra = {}) =>
    handler(
      new Request("https://example.invalid/delete", {
        method: "POST",
        headers: {
          origin,
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          ...extra.headers,
        },
        body: extra.body || JSON.stringify({ confirmation: "ELIMINAR" }),
      }),
    );
  return { run, calls };
}
test("cuenta propia con contraseña reciente puede eliminarse", async () => {
  const f = fixture();
  const response = await f.run();
  assert.equal((await response.json()).code, "DELETED");
  assert.equal(f.calls.filter((c) => c.method === "DELETE").length, 1);
});
for (const [name, options, expected] of [
  ["sesión inválida", { verified: false }, "AUTH_REQUIRED"],
  ["contraseña antigua", { age: 301 }, "REAUTH_REQUIRED"],
  ["fecha futura", { age: -1 }, "REAUTH_REQUIRED"],
  ["propietario", { eligible: false }, "DENIED"],
  ["MFA requerido", { factors: [{ status: "verified" }] }, "MFA_REQUIRED"],
])
  test(name, async () => {
    const f = fixture(options);
    assert.equal((await (await f.run()).json()).code, expected);
    assert.equal(
      f.calls.some((c) => c.method === "DELETE"),
      false,
    );
  });
test("MFA reciente permite eliminar estudiante", async () => {
  const f = fixture({ factors: [{ status: "verified" }], aal: "aal2" });
  assert.equal((await (await f.run()).json()).code, "DELETED");
});
test("fallo del proveedor no anuncia borrado", async () => {
  const f = fixture({ deletionOK: false });
  assert.equal((await (await f.run()).json()).code, "DELETE_NOT_CONFIRMED");
});
test("origen no autorizado y confirmación incorrecta no contactan al proveedor", async () => {
  const f = fixture();
  assert.equal((await f.run({ headers: { origin: "https://evil.invalid" } })).status, 403);
  assert.equal((await f.run({ body: '{"confirmation":"NO"}' })).status, 400);
  assert.equal(f.calls.length, 0);
});
test("candidate deployment fails closed on the pilot URL", async () => {
  const expectedUrl = "https://bpkjqxsvvhawfraliooh.supabase.co";
  const origin = "http://127.0.0.1:4402";
  for (const [url, status] of [
    [expectedUrl, 401],
    ["https://znsuiyxhsfiknzieevmy.supabase.co", 503],
  ]) {
    const handler = createDeleteHandler({
      url,
      expectedUrl,
      serviceKey: "fixture",
      origins: [origin],
      request: () => {
        throw new Error("Unexpected upstream request");
      },
    });
    const result = await handler(
      new Request("https://example.invalid", {
        method: "POST",
        headers: { origin },
      }),
    );
    assert.equal(result.status, status);
  }
});
