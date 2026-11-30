import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomUUID } from "node:crypto";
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
const clients = [0, 1].map(() =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(15000), cache: "no-store" }),
    },
  }),
);
async function login(client) {
  const result = await client.auth.signInWithPassword({
    email: credentials.PLATFORM_TEST_EMAIL_A,
    password: credentials.PLATFORM_TEST_PASSWORD_A,
  });
  assert.ok(
    !result.error && result.data.user?.email === "student-a@example.invalid",
    "No se validó cuenta ficticia A",
  );
  return result.data.user.id;
}
async function read(client, id) {
  const result = await client
    .from("student_progress")
    .select("*")
    .eq("user_id", id)
    .eq("activity_id", topic.id)
    .eq("activity_version", topic.version)
    .maybeSingle();
  assert.ok(!result.error, "No se pudo consultar avance");
  return result.data;
}
try {
  const id = await login(clients[0]);
  const previous = await read(clients[0], id);
  const result = await clients[0].rpc("save_activity_progress", {
    p_activity_id: topic.id,
    p_version: topic.version,
    p_checkpoint: previous?.checkpoint || "read",
    p_state: previous?.state || "in_progress",
    p_expected_revision: previous?.revision || 0,
    p_request_id: randomUUID(),
  });
  assert.ok(!result.error, "No se confirmó guardado del tema");
  await clients[0].auth.signOut({ scope: "local" });
  assert.equal(await login(clients[1]), id);
  const restored = await read(clients[1], id);
  assert.equal(restored?.revision, (previous?.revision || 0) + 1);
  assert.equal(restored.state, previous?.state || "in_progress");
  assert.equal(restored.checkpoint, previous?.checkpoint || "read");
  console.log(
    "PASS: guardado confirmado y recuperado tras nuevo inicio de sesión con cuenta ficticia A; estado anterior conservado.",
  );
} catch (error) {
  console.error(
    error instanceof assert.AssertionError ? error.message : "Fallo de comprobación remota",
  );
  process.exitCode = 1;
} finally {
  for (const client of clients) await client.auth.signOut({ scope: "local" });
}
