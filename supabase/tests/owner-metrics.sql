begin;
set local role anon;
do $$ begin
  begin perform public.owner_learning_metrics(); raise exception 'Anonymous metrics accepted';
  exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
do $$ begin
  begin perform public.owner_learning_metrics(); raise exception 'Student metrics accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1"}',true);
do $$ begin
  begin perform public.owner_learning_metrics(); raise exception 'Metrics without MFA accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ declare m jsonb; begin
  m := public.owner_learning_metrics();
  if (m->>'confirmed_students')::int <> 2 or (m->>'active_students')::int <> 1
    or (m->>'suspended_students')::int <> 1 then raise exception 'Account totals incorrect'; end if;
  if m ? 'email' or m ? 'user_id' or (select count(*) from jsonb_object_keys(m)) <> 8 then
    raise exception 'Metrics contract incorrect'; end if;
end $$;
reset role;
-- Use a copy of a real fixture record to test exclusion and time windows.
insert into public.student_progress
select '00000000-0000-4000-8000-000000000003'::uuid, activity_id, activity_version,
 state, checkpoint, revision, started_at, updated_at, completed_at, reporting, last_request_id, last_payload
from public.student_progress where user_id = '00000000-0000-4000-8000-000000000002';
update public.student_progress set updated_at = now() - interval '31 days'
where user_id <> '00000000-0000-4000-8000-000000000003';
do $$ declare m jsonb; expected bigint; begin
  m := public.owner_learning_metrics();
  select count(*) into expected from public.student_progress p
    join auth.users u on u.id = p.user_id where u.email_confirmed_at is not null
    and p.user_id <> '00000000-0000-4000-8000-000000000003';
  if (m->>'started_records')::bigint <> expected then raise exception 'Owner progress included'; end if;
  if (m->>'students_updated_30d')::int <> 0 then raise exception 'Old progress counted as recent'; end if;
end $$;
rollback;
select 'PASS: metrics authorization, totals, owner exclusion, privacy and 30-day window';
