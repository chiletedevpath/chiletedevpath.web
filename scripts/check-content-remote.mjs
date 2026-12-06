import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { validateConfig } from "./test-platform-api.mjs";
import { webcrypto, createHash } from "node:crypto";
import { excelTopics } from "../src/data/excel-topics.js";
import { getLearningCatalog } from "../src/data/learning-catalog.js";
import { validateWorkbookBundle } from "../src/data/workbook-contract.js";

const credentials = parseEnv(readFileSync(".env.platform-test.local", "utf8"));
const { url, key } = validateConfig(parseEnv(readFileSync(".env.local", "utf8")), credentials);
const suspended = process.argv.includes("--expect-suspended");
const excel = process.argv.includes("--excel");
assert.ok(!(excel && suspended), "Usa comprobaciones separadas para Excel y suspensión.");
const activity = excel ? excelTopics[0].id : "programming-variables";
const call = (token, id = activity) =>
  fetch(`${url}/functions/v1/learning-content?activity=${id}&version=1&lang=es`, {
    headers: {
      Origin: excel ? "https://piloto.chiletedevpath.com" : "http://127.0.0.1:4401",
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
  else assert.equal(body.activity_id, activity);
  const direct = await client
    .from("learning_content")
    .select("activity_id")
    .eq("activity_id", activity);
  assert.ok(!direct.error && Array.isArray(direct.data), "No se pudo verificar RLS directamente.");
  assert.equal(direct.data.length, suspended ? 0 : excel ? 1 : 2, "Resultado RLS inesperado.");
  if (excel) {
    const manifest = JSON.parse(readFileSync(".local-content/excel-manifest.json", "utf8"));
    let files = 0;
    for (const topic of excelTopics) {
      const result = await call(login.data.session.access_token, topic.id);
      assert.equal(result.status, 200, `No se recibió ${topic.id}.`);
      assert.match(result.headers.get("cache-control") || "", /no-store/);
      assert.equal(
        result.headers.get("access-control-allow-origin"),
        "https://piloto.chiletedevpath.com",
      );
      const books = await validateWorkbookBundle(
        await result.json(),
        topic,
        webcrypto.subtle.digest.bind(webcrypto.subtle),
      );
      for (const book of books) {
        const expected = manifest.find(
          (file) => file.activityId === topic.id && file.path === `practicas/${book.name}`,
        );
        assert.ok(expected, "Archivo fuera del manifiesto revisado.");
        assert.equal(book.bytes.length, expected.bytes);
        assert.equal(createHash("sha256").update(book.bytes).digest("hex"), expected.sha256);
        files++;
      }
    }
    assert.equal(files, 12);
    const published = await client
      .from("learning_activities")
      .select("activity_id,version")
      .eq("enabled", true);
    assert.ok(
      !published.error && Array.isArray(published.data),
      "No se verificó el catálogo remoto.",
    );
    const tracked = getLearningCatalog()
      .flatMap((path) => path.modules)
      .flatMap((module) => module.activities)
      .filter((item) => item.progress);
    for (const item of tracked)
      assert.ok(
        published.data.some((row) => row.activity_id === item.id && row.version === item.version),
        `Falta habilitar ${item.id}.`,
      );
    console.log(
      `PASS: Excel remoto, ${excelTopics.length} módulos, ${files} libros con hashes originales; ${tracked.length} actividades de avance habilitadas. No se modificó progreso.`,
    );
  }
  console.log(
    suspended
      ? "PASS: cuenta ficticia suspendida denegada por función y RLS."
      : excel
        ? "PASS: cuenta ficticia activa recibe Excel mediante función y RLS."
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
