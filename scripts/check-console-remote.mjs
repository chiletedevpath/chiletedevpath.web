import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { validateConfig } from "./test-platform-api.mjs";
import { sourceTopics } from "../src/data/source-topics.js";
const topicId =
  process.argv.find((arg) => arg.startsWith("--topic="))?.slice(8) || "programming-console";
const topic = sourceTopics.find((topic) => topic.id === topicId);
assert.ok(topic, "Unknown reviewed topic");
const credentials = parseEnv(readFileSync(".env.platform-test.local", "utf8"));
const { url, key } = validateConfig(parseEnv(readFileSync(".env.local", "utf8")), credentials);
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const suspended = process.argv.includes("--expect-suspended");
try {
  const endpoint = `${url}/functions/v1/learning-content?activity=${topic.id}&version=${topic.version}&lang=es`;
  const headers = { Origin: "http://127.0.0.1:4401", apikey: key };
  const denied = await fetch(endpoint, { headers, signal: AbortSignal.timeout(15000) });
  assert.equal(denied.status, 401);
  const login = await client.auth.signInWithPassword({
    email: credentials.PLATFORM_TEST_EMAIL_A,
    password: credentials.PLATFORM_TEST_PASSWORD_A,
  });
  assert.ok(!login.error, "Cuenta ficticia no disponible");
  const response = await fetch(endpoint, {
    headers: { ...headers, Authorization: `Bearer ${login.data.session.access_token}` },
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, suspended ? 404 : 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const row = await response.json();
  const direct = await client
    .from("learning_content")
    .select("activity_id")
    .eq("activity_id", topic.id)
    .eq("version", topic.version)
    .eq("language", "es");
  assert.ok(!direct.error && Array.isArray(direct.data), "No se pudo comprobar RLS");
  assert.equal(direct.data.length, suspended ? 0 : 1);
  if (suspended) {
    assert.ok(!row.body, "Cuenta suspendida recibió materiales");
    console.log(
      "PASS: paquete denegado a cuenta ficticia suspendida por función y RLS; sin contenido ni caché.",
    );
  } else {
    assert.equal(row.body.format, "source-bundle-v1");
    assert.equal(row.activity_id, topic.id);
    assert.equal(row.version, topic.version);
    const manifest = JSON.parse(
      readFileSync(
        `.local-content/${topic.id === "programming-console" ? "console" : topic.id}-manifest.json`,
        "utf8",
      ),
    );
    const actual = row.body.materials.map(({ path, text, bytes, sha256 }) => {
      assert.equal(Buffer.byteLength(text), bytes);
      assert.equal(createHash("sha256").update(text).digest("hex"), sha256);
      return { path, bytes, sha256 };
    });
    assert.deepEqual(actual, manifest);
    console.log(
      `PASS: ${topic.id}: ${actual.length} archivos remotos coinciden en ruta, bytes y SHA-256; acceso anónimo denegado y no-store presente.`,
    );
  }
} catch (error) {
  console.error(
    error instanceof assert.AssertionError
      ? error.message
      : "Fallo al verificar importación remota",
  );
  process.exitCode = 1;
} finally {
  await client.auth.signOut({ scope: "local" });
}
