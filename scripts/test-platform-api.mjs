import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const projectUrl = "https://znsuiyxhsfiknzieevmy.supabase.co";
const activity = "fundamentals-input-process-output";
const columns = "user_id,activity_id,activity_version,checkpoint,state,revision,updated_at";

export function validateConfig(publicEnv, credentials) {
  assert.equal(publicEnv.PUBLIC_PLATFORM_URL, projectUrl, "Solo se admite el proyecto de pruebas.");
  assert.ok(
    publicEnv.PUBLIC_PLATFORM_PUBLISHABLE_KEY?.startsWith("sb_publishable_"),
    "Se requiere una clave publicable, nunca una clave administrativa.",
  );
  for (const [suffix, email] of [
    ["A", "student-a@example.invalid"],
    ["B", "student-b@example.invalid"],
  ]) {
    assert.equal(
      credentials[`PLATFORM_TEST_EMAIL_${suffix}`],
      email,
      "Solo se admiten las dos identidades ficticias acordadas.",
    );
    assert.ok(
      credentials[`PLATFORM_TEST_PASSWORD_${suffix}`]?.length >= 8,
      "Faltan las contraseñas locales de las cuentas de prueba.",
    );
  }
  return { url: projectUrl, key: publicEnv.PUBLIC_PLATFORM_PUBLISHABLE_KEY };
}

export async function runIsolation(config, credentials, report = console.log) {
  const clients = ["A", "B"].map(() =>
    createClient(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(15000) }),
      },
    }),
  );
  let step = "autenticación";
  const check = (condition) => assert.ok(condition, "La comprobación no se cumplió.");
  const read = async (client) => {
    const result = await client.from("student_progress").select(columns);
    check(!result.error && Array.isArray(result.data));
    return result.data;
  };
  const save = async (client, current, requestId) => {
    const result = await client.rpc("save_activity_progress", {
      p_activity_id: activity,
      p_version: 1,
      p_checkpoint: current?.checkpoint || "identify",
      p_state: current?.state || "in_progress",
      p_expected_revision: current?.revision || 0,
      p_request_id: requestId,
    });
    check(!result.error);
    const row = Array.isArray(result.data) ? result.data[0] : result.data;
    check(row?.revision === (current?.revision || 0) + 1);
    return row;
  };
  try {
    const users = [];
    for (const [index, suffix] of ["A", "B"].entries()) {
      const login = await clients[index].auth.signInWithPassword({
        email: credentials[`PLATFORM_TEST_EMAIL_${suffix}`],
        password: credentials[`PLATFORM_TEST_PASSWORD_${suffix}`],
      });
      check(!login.error);
      const verified = await clients[index].auth.getUser();
      check(!verified.error && verified.data.user?.email_confirmed_at);
      check(verified.data.user.email === credentials[`PLATFORM_TEST_EMAIL_${suffix}`]);
      users.push(verified.data.user);
    }
    check(users[0].id !== users[1].id);
    report("PASS: dos sesiones reales con correos confirmados.");
    step = "permisos y perfiles";
    for (let i = 0; i < 2; i++) {
      const client = clients[i];
      const admin = await client.rpc("owner_student_directory");
      check(admin.error?.code === "42501");
      const profiles = await client.from("student_profiles").select("user_id,display_name");
      check(
        !profiles.error && profiles.data?.length === 1 && profiles.data[0].user_id === users[i].id,
      );
      const foreign = await client
        .from("student_profiles")
        .select("user_id")
        .eq("user_id", users[1 - i].id);
      check(!foreign.error && foreign.data?.length === 0);
    }
    report("PASS: perfiles propios y acceso administrativo rechazado.");
    step = "guardado propio e idempotencia";
    const before = await Promise.all(clients.map(read));
    before.forEach((rows, i) => check(rows.every((row) => row.user_id === users[i].id)));
    const saved = [];
    for (let i = 0; i < 2; i++) {
      const current = before[i].find(
        (row) => row.activity_id === activity && row.activity_version === 1,
      );
      const requestId = randomUUID();
      const row = await save(clients[i], current, requestId);
      check(row.user_id === users[i].id);
      const retry = await save(clients[i], current, requestId);
      check(retry.revision === row.revision && retry.updated_at === row.updated_at);
      saved.push(await read(clients[i]));
    }
    report("PASS: guardado propio y reintento sin duplicar la revisión.");
    step = "aislamiento cruzado";
    for (let i = 0; i < 2; i++) {
      const client = clients[i];
      const foreignId = users[1 - i].id;
      const foreign = await client
        .from("student_progress")
        .select(columns)
        .eq("user_id", foreignId);
      check(!foreign.error && foreign.data?.length === 0);
      const update = await client
        .from("student_progress")
        .update({ checkpoint: "explain" })
        .eq("user_id", foreignId)
        .select(columns);
      check(update.error?.code === "42501");
      const insert = await client
        .from("student_progress")
        .insert({ user_id: foreignId, activity_id: activity, activity_version: 1 });
      check(insert.error?.code === "42501");
      // There is deliberately no caller-supplied user parameter in the RPC.
      const forged = await client.rpc("save_activity_progress", {
        p_activity_id: activity,
        p_version: 1,
        p_checkpoint: "identify",
        p_state: "in_progress",
        p_expected_revision: 0,
        p_request_id: randomUUID(),
        p_user_id: foreignId,
      });
      check(forged.error?.code === "PGRST202");
    }
    const after = await Promise.all(clients.map(read));
    check(JSON.stringify(after) === JSON.stringify(saved));
    report("PASS: lectura, escritura y suplantación cruzadas rechazadas en ambos sentidos.");
    report("PASS: los registros propios permanecen intactos tras las solicitudes rechazadas.");
  } catch {
    // Never print provider errors, assertions or payloads containing account identifiers.
    throw new Error(
      `Prueba detenida en: ${step}. No se imprimieron credenciales ni respuestas privadas.`,
    );
  } finally {
    for (const client of clients) {
      await client.auth.signOut({ scope: "local" }).catch(() => {});
      client.auth.stopAutoRefresh();
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const publicEnv = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
    const credentials = parseEnv(
      readFileSync(new URL("../.env.platform-test.local", import.meta.url), "utf8"),
    );
    const config = validateConfig(publicEnv, credentials);
    if (!process.argv.includes("--run")) {
      console.log(
        "Configuración válida. Para guardar avances ficticios y probar aislamiento: npm run platform:api:test -- --run",
      );
    } else await runIsolation(config, credentials);
  } catch {
    console.error(
      "Prueba no completada. Revisa la configuración local y las cuentas ficticias. No se muestran datos privados.",
    );
    process.exitCode = 1;
  }
}
