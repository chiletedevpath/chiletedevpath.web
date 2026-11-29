import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { validateConfig } from "./test-platform-api.mjs";

const credentials = parseEnv(readFileSync(".env.platform-test.local", "utf8"));
const { url, key } = validateConfig(parseEnv(readFileSync(".env.local", "utf8")), credentials);
const suspended = process.argv.includes("--expect-suspended");
const endpoint = `${url}/functions/v1/learning-content?activity=programming-variables&version=1&lang=es`;
const call = (token) =>
  fetch(endpoint, {
    headers: {
      Origin: "http://127.0.0.1:4401",
      apikey: key,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
try {
  for (const token of [null, "invalid-session"]) {
    const response = await call(token);
    assert.equal(response.status, 401, "No se confirmó rechazo de sesión ausente o inválida.");
    const body = await response.json();
    assert.ok(!body.body, "Respuesta denegada contiene contenido.");
    assert.match(response.headers.get("cache-control") || "", /no-store/);
  }
  console.log("PASS: sin sesión y sesión inválida denegadas sin contenido; no-store presente.");
  const login = await client.auth.signInWithPassword({
    email: credentials.PLATFORM_TEST_EMAIL_A,
    password: credentials.PLATFORM_TEST_PASSWORD_A,
  });
  assert.ok(
    !login.error && login.data.user?.email === "student-a@example.invalid",
    "No se autenticó la cuenta ficticia A.",
  );
  const response = await call(login.data.session.access_token);
  assert.equal(response.status, suspended ? 404 : 200, "Estado de acceso inesperado.");
  const body = await response.json();
  if (suspended) assert.ok(!body.body, "Cuenta suspendida recibió contenido.");
  else assert.equal(body.activity_id, "programming-variables");
  const direct = await client
    .from("learning_content")
    .select("activity_id")
    .eq("activity_id", "programming-variables");
  assert.ok(!direct.error && Array.isArray(direct.data), "No se pudo verificar RLS directamente.");
  assert.equal(direct.data.length, suspended ? 0 : 2, "Resultado RLS inesperado.");
  console.log(
    suspended
      ? "PASS: cuenta ficticia suspendida denegada por función y RLS."
      : "PASS: cuenta ficticia activa recibe la práctica y RLS permite ambas traducciones.",
  );
} catch (error) {
  console.error(
    `FAIL: ${error instanceof assert.AssertionError ? error.message : "No se pudo completar la comprobación remota."}`,
  );
  process.exitCode = 1;
} finally {
  await client.auth.signOut({ scope: "local" });
}
