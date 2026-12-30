import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";

const name = `cdp-content-test-${randomUUID()}`;
const image = "postgres:17-alpine";
const docker = (args, input) => {
  const result = spawnSync("docker", args, { input, encoding: "utf8", timeout: 60000 });
  if (result.error || result.status !== 0)
    throw new Error(result.error?.message || result.stderr || result.stdout);
  return result.stdout.trim();
};
const sql = (input, atomic = false, encoding = "UTF8") =>
  docker(
    [
      "exec",
      "-i",
      "-e",
      `PGCLIENTENCODING=${encoding}`,
      name,
      "psql",
      "-X",
      "-qAt",
      "-U",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      ...(atomic ? ["--single-transaction", "--file=-"] : []),
    ],
    input,
  );
const snapshot = () =>
  sql(`select jsonb_build_object(
  'users',(select jsonb_agg(to_jsonb(t) order by id) from auth.users t),
  'profiles',(select jsonb_agg(to_jsonb(t) order by user_id) from public.student_profiles t),
  'states',(select jsonb_agg(to_jsonb(t) order by user_id) from private.account_states t),
  'progress',(select jsonb_agg(to_jsonb(t) order by user_id,activity_id) from public.student_progress t),
  'variables',(select jsonb_agg(to_jsonb(t) order by language) from public.learning_content t where activity_id='programming-variables'),
  'policies',(select jsonb_agg(to_jsonb(t) order by schemaname,tablename,policyname) from pg_policies t)
);`);
let created = false;
try {
  docker(["image", "inspect", image]);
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
  for (let i = 0; i < 30; i++) {
    const probe = spawnSync("docker", ["exec", name, "pg_isready", "-U", "postgres"], {
      timeout: 5000,
    });
    if (probe.status === 0) {
      ready = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.ok(ready, "Isolated PostgreSQL did not start");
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
  ])
    sql(readFileSync(file, "utf8"));
  sql(`insert into auth.users(id,email,email_confirmed_at) values ('00000000-0000-4000-8000-000000000009','fixture@example.invalid',now());
    begin; set local role authenticated;
    select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000009","aal":"aal1"}',true);
    select public.save_activity_progress('fundamentals-input-process-output',1,'identify','in_progress',0,'00000000-0000-4000-8000-000000000010'); commit;`);
  const before = snapshot();
  assert.equal(sql("select count(*) from public.learning_content;"), "2");
  const packet = readFileSync(".local-content/candidate-content-import.sql", "utf8");
  assert.ok(packet.startsWith("SET LOCAL client_encoding = 'UTF8';"));
  const oldPacket = packet.replace("SET LOCAL client_encoding = 'UTF8';", "");
  assert.throws(() => sql(oldPacket, true, "WIN1252"), /encoding|UTF8/);
  assert.equal(sql("select count(*) from public.learning_content;"), "2");
  // A late failure must undo all inserts, not only refuse a changed starting inventory.
  assert.throws(() => sql(packet + "\nselect 1/0;", true, "WIN1252"), /division by zero/);
  assert.equal(sql("select count(*) from public.learning_content;"), "2");
  assert.equal(sql("select count(*) from public.learning_activities;"), "3");
  assert.equal(snapshot(), before);
  sql(packet, true, "WIN1252");
  assert.equal(sql("select count(*) from public.learning_content where enabled;"), "27");
  assert.equal(sql("select count(*) from public.learning_activities where enabled;"), "27");
  assert.equal(
    snapshot(),
    before,
    "Import changed existing student data, policies or bilingual variables",
  );
  assert.throws(() => sql(packet, true), /El inventario cambio/);
  assert.equal(snapshot(), before);
  const texts =
    sql(`select jsonb_build_object('text',m->>'text','bytes',m->>'bytes','sha256',m->>'sha256')
    from public.learning_content c cross join lateral jsonb_array_elements(c.body->'materials') m
    where c.body->>'format'='source-bundle-v1';`)
      .split(/\r?\n/)
      .map((line) => JSON.parse(line));
  assert.ok(texts.length > 200);
  for (const material of texts) {
    const bytes = Buffer.from(material.text, "utf8");
    assert.equal(bytes.length, Number(material.bytes));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), material.sha256);
  }
  console.log(
    `PASS: WIN1252 failure reproduced; UTF8 import preserves ${texts.length} source hashes. 27 activities, 27 contents; bilingual variables, accounts, profiles, progress and policies preserved; rollback and duplicate refusal verified. No remote connection.`,
  );
} finally {
  if (created) docker(["rm", "-f", "-v", name]);
}
