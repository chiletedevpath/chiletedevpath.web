begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ begin
  if public.can_delete_own_account() then raise exception 'Owner deletion eligible'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
do $$ begin
  if not public.can_delete_own_account() then raise exception 'Student deletion denied'; end if;
end $$;
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists(select 1 from public.student_profiles where user_id = '00000000-0000-4000-8000-000000000002')
    or exists(select 1 from public.student_progress where user_id = '00000000-0000-4000-8000-000000000002')
    or exists(select 1 from private.account_states where user_id = '00000000-0000-4000-8000-000000000002') then
    raise exception 'Deletion did not cascade';
  end if;
end $$;
rollback;
select 'PASS: owner protected, student eligibility and cascade deletion';
