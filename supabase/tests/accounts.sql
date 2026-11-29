insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
('00000000-0000-4000-8000-000000000001','a@example.invalid',now(),'{"display_name":"Student A","role":"owner"}'),
('00000000-0000-4000-8000-000000000002','b@example.invalid',now(),'{"display_name":"Student B"}'),
('00000000-0000-4000-8000-000000000003','owner@example.invalid',now(),'{"display_name":"Owner"}'),
('00000000-0000-4000-8000-000000000004','unverified@example.invalid',null,'{}');
do $$ begin
  if (select count(*) from private.platform_owner) <> 0 then raise exception 'Signup assigned owner'; end if;
end $$;
insert into private.platform_owner(user_id) values ('00000000-0000-4000-8000-000000000003');
do $$ begin
  begin
    insert into private.platform_owner(user_id) values ('00000000-0000-4000-8000-000000000001');
    raise exception 'Second owner accepted';
  exception when unique_violation then null; end;
end $$;

begin;
set local role anon;
do $$ begin
  begin perform * from public.student_profiles; raise exception 'Anonymous read accepted';
  exception when insufficient_privilege then null; end;
  begin perform * from public.owner_student_directory(); raise exception 'Anonymous RPC accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","role":"owner"}',true);
do $$ declare affected integer; begin
  if (select count(*) from public.student_profiles) <> 1 then raise exception 'Student isolation failed'; end if;
  update public.student_profiles set display_name = 'Changed B' where user_id = '00000000-0000-4000-8000-000000000002';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Cross-account write accepted'; end if;
  update public.student_profiles set display_name = 'Changed A' where user_id = '00000000-0000-4000-8000-000000000001';
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Own update denied'; end if;
  begin update public.student_profiles set user_id = '00000000-0000-4000-8000-000000000002'; raise exception 'Identity update accepted';
  exception when insufficient_privilege then null; end;
  begin delete from public.student_profiles; raise exception 'Direct deletion accepted';
  exception when insufficient_privilege then null; end;
  begin insert into private.platform_owner(user_id) values ('00000000-0000-4000-8000-000000000001'); raise exception 'Self elevation accepted';
  exception when insufficient_privilege then null; end;
  begin perform * from public.owner_student_directory(); raise exception 'Forged role accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1"}',true);
do $$ begin
  begin perform * from public.owner_student_directory(); raise exception 'Owner without MFA accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ begin
  if (select count(*) from public.owner_student_directory()) <> 2 then raise exception 'Owner directory incorrect'; end if;
  if (select count(*) from public.student_profiles) <> 1 then raise exception 'Owner got unrestricted profiles'; end if;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","aal":"aal2"}',true);
do $$ begin
  if exists(select 1 from public.student_profiles) then raise exception 'Unverified account accepted'; end if;
end $$;
rollback;
update private.account_states set state = 'suspended' where user_id = '00000000-0000-4000-8000-000000000001';
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
do $$ begin
  if exists(select 1 from public.student_profiles) then raise exception 'Suspended account accepted'; end if;
end $$;
rollback;
select 'PASS: signup, singleton owner, isolation, escalation, MFA claims, verification and suspension' as result;
