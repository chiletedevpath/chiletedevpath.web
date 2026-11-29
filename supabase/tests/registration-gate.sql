begin;
insert into private.registration_allowlist(email,expires_at) values
('allowed@example.invalid',now()+interval '1 hour'),('expired@example.invalid',now()-interval '1 minute');
set local role supabase_auth_admin;
do $$ begin
  if public.before_student_registration('{"user":{"email":"allowed@example.invalid"}}') <> '{}'::jsonb then raise exception 'Allowed email denied'; end if;
  if public.before_student_registration('{"user":{"email":"ALLOWED@example.invalid"}}') <> '{}'::jsonb then raise exception 'Case normalization failed'; end if;
  if not (public.before_student_registration('{"user":{"email":"expired@example.invalid"}}') ? 'error') then raise exception 'Expired email accepted'; end if;
  if not (public.before_student_registration('{"user":{"email":"other@example.invalid","user_metadata":{"role":"owner"}}}') ? 'error') then raise exception 'Unknown email accepted'; end if;
  if not (public.before_student_registration('{}') ? 'error') then raise exception 'Empty identity accepted'; end if;
end $$;
set local role authenticated;
do $$ begin
  begin perform public.before_student_registration('{}'); raise exception 'Student hook call accepted';
  exception when insufficient_privilege then null; end;
  begin insert into private.registration_allowlist values('self@example.invalid', now()+interval '1 day', now()); raise exception 'Student allowlist edit accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'PASS: registration allowlist, expiry, metadata isolation and restricted hook';
