begin;
set local role anon;
do $$ begin
  begin perform * from public.learning_content; raise exception 'Anonymous content accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

begin;
-- Independent fixtures avoid assumptions about earlier test deletions.
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000091','content-active@example.invalid',now()),
('00000000-0000-4000-8000-000000000092','content-suspended@example.invalid',now()),
('00000000-0000-4000-8000-000000000093','content-unconfirmed@example.invalid',null);
update private.account_states set state = 'suspended' where user_id = '00000000-0000-4000-8000-000000000092';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000091"}',true);
do $$ begin
  if (select count(*) from public.learning_content) <> 2 then raise exception 'Active content missing'; end if;
  begin delete from public.learning_content; raise exception 'Student content write accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000092"}',true);
do $$ begin
  if exists(select 1 from public.learning_content) then raise exception 'Suspended content accepted'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000093"}',true);
do $$ begin
  if exists(select 1 from public.learning_content) then raise exception 'Unconfirmed content accepted'; end if;
end $$;
rollback;
