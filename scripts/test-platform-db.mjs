import { spawn, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createHash } from "node:crypto";
import { sourceTopics } from "../src/data/source-topics.js";

const image = "postgres:17-alpine";
const name = `cdp-platform-test-${randomUUID()}`;
function docker(args, options = {}) {
  const result = spawnSync("docker", args, { encoding: "utf8", timeout: 60000, ...options });
  if (result.error || result.status !== 0)
    throw new Error(result.error?.message || result.stderr || result.stdout);
  return result.stdout;
}
let created = false;
try {
  docker(["image", "inspect", image]);
  // No host ports or mounts; never uses an existing database.
  docker([
    "run",
    "--rm",
    "-d",
    "--network",
    "none",
    "--name",
    name,
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    image,
  ]);
  created = true;
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    const result = spawnSync(
      "docker",
      ["exec", name, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"],
      {
        timeout: 5000,
      },
    );
    if (result.status === 0) {
      ready = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error("The isolated PostgreSQL instance did not start.");
  for (const file of [
    "supabase/tests/fixture.sql",
    "supabase/migrations/202611050001_accounts.sql",
    "supabase/migrations/202611050002_progress.sql",
    "supabase/migrations/202611050003_owner_management.sql",
    "supabase/migrations/202611050004_account_deletion.sql",
    "supabase/migrations/202611050005_owner_metrics.sql",
    "supabase/migrations/202611070001_registration_gate.sql",
    "supabase/migrations/202611280001_learning_content.sql",
    "supabase/migrations/202611280002_variables_progress.sql",
    "supabase/migrations/202611290001_console_progress.sql",
    "supabase/tests/accounts.sql",
    "supabase/tests/progress.sql",
    "supabase/tests/owner-management.sql",
    "supabase/tests/account-deletion.sql",
    "supabase/tests/owner-metrics.sql",
    "supabase/tests/registration-gate.sql",
    "supabase/tests/learning-content.sql",
  ]) {
    const sql = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const output = docker(
      ["exec", "-i", name, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres"],
      { input: sql },
    );
    console.log(`${file}: OK`);
    if (output.includes("PASS:")) console.log(output.slice(output.lastIndexOf("PASS:")));
  }
  if (process.argv.includes("--expansion")) {
    const sql = readFileSync(
      new URL("../.local-content/programming-expansion-import.sql", import.meta.url),
      "utf8",
    );
    docker(["exec", "-i", name, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres"], {
      input: sql,
    });
    const result = docker(["exec", "-i", name, "psql", "-X", "-At", "-U", "postgres"], {
      input:
        "select count(*), sum(jsonb_array_length(body->'materials')) from public.learning_content where body->>'format'='source-bundle-v1';",
    });
    assert.equal(result.trim(), "13|189");
    console.log("PASS: atomic expansion import, 13 topics and 189 materials");
  }
  if (process.argv.includes("--excel")) {
    const sql = readFileSync(
      new URL("../.local-content/excel-import.sql", import.meta.url),
      "utf8",
    );
    const args = ["exec", "-i", name, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres"];
    docker(args, { input: sql });
    const output = docker(["exec", "-i", name, "psql", "-X", "-At", "-U", "postgres"], {
      input: `select jsonb_build_object('activityId',c.activity_id,'path',m->>'path','base64',m->>'base64')
        from public.learning_content c cross join lateral jsonb_array_elements(c.body->'materials') m
        where c.body->>'format'='workbook-bundle-v1' order by c.activity_id,m->>'path';`,
    });
    const rows = output
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line));
    const manifest = JSON.parse(
      readFileSync(new URL("../.local-content/excel-manifest.json", import.meta.url), "utf8"),
    );
    assert.equal(rows.length, 12);
    assert.equal(new Set(rows.map((row) => row.activityId)).size, 10);
    for (const row of rows) {
      const file = manifest.find(
        (entry) => entry.activityId === row.activityId && entry.path === row.path,
      );
      assert.ok(file);
      const bytes = Buffer.from(row.base64, "base64");
      assert.equal(bytes.length, file.bytes);
      assert.equal(createHash("sha256").update(bytes).digest("hex"), file.sha256);
    }
    assert.throws(() => docker(args, { input: sql }), /duplicate key/);
    console.log(
      "PASS: Excel import, 10 modules, 12 exact workbook hashes, duplicate import rejected",
    );
  }
  const topicArgument = process.argv.find((value) => value.startsWith("--topic="));
  if (topicArgument) {
    const topic = sourceTopics.find((topic) => topic.id === topicArgument.slice(8));
    assert.ok(topic, "Unknown reviewed topic");
    const sql = readFileSync(
      new URL(`../.local-content/${topic.id}-import.sql`, import.meta.url),
      "utf8",
    );
    docker(["exec", "-i", name, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres"], {
      input: sql,
    });
    const count = docker(["exec", "-i", name, "psql", "-X", "-At", "-U", "postgres"], {
      input: `select jsonb_array_length(body->'materials') from public.learning_content where activity_id='${topic.id}' and version=${topic.version} and language='es';`,
    });
    assert.equal(Number(count.trim()), topic.materialCount);
    console.log(`PASS: generated import ${topic.id} validated in isolated PostgreSQL`);
  }
  const compete = (requestId) =>
    new Promise((resolve, reject) => {
      const child = spawn(
        "docker",
        ["exec", "-i", name, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres"],
        { timeout: 15000 },
      );
      let output = "";
      child.stdout.on("data", (data) => (output += data));
      child.stderr.on("data", (data) => (output += data));
      child.on("error", reject);
      child.on("close", (code) => resolve({ code, output }));
      child.stdin.end(`begin;
      set local role authenticated;
      select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
      select public.save_activity_progress('fundamentals-input-process-output',1,'check','in_progress',1,'${requestId}');
      select pg_sleep(0.1);
      commit;`);
    });
  const concurrent = await Promise.all([
    compete("20000000-0000-4000-8000-000000000001"),
    compete("20000000-0000-4000-8000-000000000002"),
  ]);
  assert.equal(concurrent.filter((result) => result.code === 0).length, 1);
  assert.match(concurrent.find((result) => result.code !== 0).output, /Progress changed/);
  console.log("PASS: concurrent writes keep one winner and reject the stale revision");
  const snapshot = docker([
    "exec",
    name,
    "pg_dump",
    "-U",
    "postgres",
    "--no-owner",
    "--clean",
    "--if-exists",
    "--schema=auth",
    "--schema=public",
    "--schema=private",
  ]);
  docker(["exec", name, "createdb", "-U", "postgres", "cdp_restore"]);
  docker(
    [
      "exec",
      "-i",
      name,
      "psql",
      "-X",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "cdp_restore",
    ],
    { input: snapshot },
  );
  const query = (database, sql) =>
    docker(["exec", name, "psql", "-X", "-At", "-U", "postgres", "-d", database, "-c", sql]).trim();
  const inventory = `select jsonb_build_object(
    'tables', (select jsonb_agg(jsonb_build_array(n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity) order by n.nspname,c.relname)
      from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname in ('auth','public','private') and c.relkind='r'),
    'policies', (select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname)
      from pg_policies p where schemaname in ('auth','public','private')),
    'functions', (select jsonb_agg(jsonb_build_array(n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),pg_get_functiondef(p.oid),
      has_function_privilege('anon',p.oid,'EXECUTE'),has_function_privilege('authenticated',p.oid,'EXECUTE'))
      order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid))
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname in ('auth','public','private') and p.prokind='f'),
    'table_grants', (select jsonb_agg(to_jsonb(g)-'table_catalog' order by table_schema,table_name,grantor,grantee,privilege_type)
      from information_schema.table_privileges g where table_schema in ('auth','public','private')),
    'column_grants', (select jsonb_agg(to_jsonb(g)-'table_catalog' order by table_schema,table_name,column_name,grantor,grantee,privilege_type)
      from information_schema.column_privileges g where table_schema in ('auth','public','private')),
    'triggers', (select jsonb_agg(pg_get_triggerdef(t.oid) order by n.nspname,c.relname,t.tgname)
      from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
      where n.nspname in ('auth','public','private') and not t.tgisinternal)
    );`;
  const before = JSON.parse(query("postgres", inventory));
  assert.deepEqual(
    JSON.parse(query("cdp_restore", inventory)),
    before,
    "Restore changed schema or security contracts",
  );
  for (const [schema, table] of before.tables) {
    const identifier = (value) => `"${value.replaceAll('"', '""')}"`;
    const digest = `select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(value order by value::text)::text,'[]')))
      from (select to_jsonb(t) as value from ${identifier(schema)}.${identifier(table)} t) records;`;
    assert.deepEqual(
      JSON.parse(query("cdp_restore", digest)),
      JSON.parse(query("postgres", digest)),
      `Restore changed rows in ${schema}.${table}`,
    );
  }
  const restoredChecks = docker(
    [
      "exec",
      "-i",
      name,
      "psql",
      "-X",
      "-qAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "cdp_restore",
    ],
    { input: readFileSync("supabase/tests/restored-database.sql", "utf8") },
  ).trim();
  assert.match(
    restoredChecks,
    /^PASS: cuentas=\d+; perfiles=\d+; avances=\d+; integridad, RLS y privilegios verificados\.$/,
  );
  console.log(restoredChecks);
  console.log(
    `PASS: isolated dump/restore preserves ${before.tables.length} tables with row hashes, all RLS policies, grants, functions and triggers (not a remote backup)`,
  );
} finally {
  if (created) docker(["rm", "-f", "-v", name]);
}
