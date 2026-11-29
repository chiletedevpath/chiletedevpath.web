import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { validateConfig } from "./test-platform-api.mjs";

const config = parseEnv(readFileSync(".env.local", "utf8"));
const credentials = parseEnv(readFileSync(".env.platform-test.local", "utf8"));
const { url, key } = validateConfig(config, credentials);
const client = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(20000) }) },
});
try {
  const login = await client.auth.signInWithPassword({
    email: credentials.PLATFORM_TEST_EMAIL_A,
    password: credentials.PLATFORM_TEST_PASSWORD_A,
  });
  assert.ok(
    !login.error && login.data.user?.email === "student-a@example.invalid",
    "No se validó la cuenta ficticia.",
  );
  const metrics = await client.rpc("owner_learning_metrics");
  assert.equal(metrics.error?.code, "42501", "Métricas no denegadas al estudiante.");
  console.log("PASS: métricas remotas denegadas al estudiante.");
  const eligibility = await client.rpc("can_delete_own_account");
  assert.ok(!eligibility.error && eligibility.data === true, "Elegibilidad no confirmada.");
  console.log("PASS: RPC de elegibilidad instalada; no se solicita borrar esta cuenta.");
  const result = await fetch(`${url}/functions/v1/delete-account`, {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      apikey: key,
      Authorization: `Bearer ${login.data.session.access_token}`,
      Origin: "http://127.0.0.1:4401",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ confirmation: "NO" }),
  });
  const body = await result.json();
  console.log(`DIAGNOSTIC: función HTTP ${result.status}; código ${body.code || "no disponible"}.`);
  assert.equal(
    body.code,
    "CONFIRMATION_REQUIRED",
    "No se confirmó llegada al manejador; revisar gateway sin desactivar controles a ciegas.",
  );
  console.log("PASS: función desplegada rechaza confirmación incorrecta sin borrar cuentas.");
} catch (error) {
  console.error(
    `FAIL: ${error instanceof assert.AssertionError ? error.message : "No se pudo completar la comprobación remota."}`,
  );
  process.exitCode = 1;
} finally {
  await client.auth.signOut({ scope: "local" });
}
