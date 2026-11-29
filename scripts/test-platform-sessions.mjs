import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { validateConfig } from "./test-platform-api.mjs";

export async function runSessionRevocation(
  config,
  credentials,
  { makeClient = createClient, report = console.log } = {},
) {
  validateConfig(
    { PUBLIC_PLATFORM_URL: config.url, PUBLIC_PLATFORM_PUBLISHABLE_KEY: config.key },
    credentials,
  );
  const clients = ["A", "A", "B"].map(() =>
    makeClient(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(15000) }),
      },
    }),
  );
  let step = "inicio de sesiones de prueba";
  const check = (condition) => assert.ok(condition);
  const login = async (client, suffix) => {
    const result = await client.auth.signInWithPassword({
      email: credentials[`PLATFORM_TEST_EMAIL_${suffix}`],
      password: credentials[`PLATFORM_TEST_PASSWORD_${suffix}`],
    });
    check(!result.error && result.data.session);
    const verified = await client.auth.getUser();
    check(!verified.error && verified.data.user?.email_confirmed_at);
    check(verified.data.user.email === credentials[`PLATFORM_TEST_EMAIL_${suffix}`]);
    return verified.data.user.id;
  };
  try {
    const first = await login(clients[0], "A");
    const previous = await login(clients[1], "A");
    const other = await login(clients[2], "B");
    check(first === previous && first !== other);
    report("PASS: dos sesiones independientes de A y una sesión de B verificadas.");
    step = "cierre global de la cuenta A";
    const closed = await clients[0].auth.signOut({ scope: "global" });
    check(!closed.error);
    report("PASS: proveedor aceptó el cierre global de A.");
    step = "rechazo de renovación de la sesión previa";
    const renewed = await clients[1].auth.refreshSession();
    const knownCodes = [
      "session_not_found",
      "refresh_token_not_found",
      "refresh_token_already_used",
    ];
    report(
      `DIAGNÓSTICO: renovación rechazada=${!!renewed.error}; HTTP=${Number.isInteger(renewed.error?.status) ? renewed.error.status : "sin error HTTP"}; código=${knownCodes.includes(renewed.error?.code) ? renewed.error.code : "otro o ausente"}; sesión devuelta=${!!renewed.data.session}.`,
    );
    check(renewed.error && [400, 401].includes(renewed.error.status));
    check(
      ["session_not_found", "refresh_token_not_found", "refresh_token_already_used"].includes(
        renewed.error.code,
      ),
    );
    step = "ausencia de sesión en la respuesta de renovación rechazada";
    check(renewed.data.session === null);
    step = "limpieza explícita de la sesión local revocada";
    const cleanup = await clients[1].auth.signOut({ scope: "local" });
    check(!cleanup.error);
    const remaining = await clients[1].auth.getSession();
    check(!remaining.error && remaining.data.session === null);
    report(
      "PASS: sesión previa de A no puede renovarse y el cierre local explícito retira su sesión.",
    );
    step = "conservación de la sesión de B";
    const independent = await clients[2].auth.refreshSession();
    check(!independent.error && independent.data.session?.user.id === other);
    report("PASS: la sesión de B sigue renovándose; no hay cierre cruzado.");
    step = "acceso nuevo de A";
    check((await login(clients[0], "A")) === first);
    report("PASS: A puede iniciar una sesión nueva después de la revocación.");
    report("LÍMITE: no se midió caducidad de JWT ni retirada visual en una pestaña antigua.");
  } catch {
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
    const env = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
    const credentials = parseEnv(
      readFileSync(new URL("../.env.platform-test.local", import.meta.url), "utf8"),
    );
    const config = validateConfig(env, credentials);
    if (!process.argv.includes("--run"))
      console.log(
        "Configuración válida. Para revocar solo las sesiones del estudiante ficticio A: npm run platform:sessions:test -- --run",
      );
    else await runSessionRevocation(config, credentials);
  } catch (error) {
    console.error(
      error.message?.startsWith("Prueba detenida en:")
        ? error.message
        : "Configuración de pruebas inválida o incompleta. No se muestran datos privados.",
    );
    process.exitCode = 1;
  }
}
