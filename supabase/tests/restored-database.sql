begin read only;

do $$
begin
  if exists (
    select 1 from public.student_profiles p
    left join auth.users u on u.id = p.user_id
    left join private.account_states s on s.user_id = p.user_id
    where u.id is null or s.user_id is null
  ) or exists (
    select 1 from public.student_progress p
    left join auth.users u on u.id = p.user_id
    left join public.learning_activities a
      on a.activity_id = p.activity_id and a.version = p.activity_version
    where u.id is null or a.activity_id is null
  ) then
    raise exception 'Integridad referencial de perfiles o avances no verificada';
  end if;

  if (select count(*) from pg_class where relrowsecurity and oid in (
    'public.student_profiles'::regclass, 'public.student_progress'::regclass,
    'private.account_states'::regclass
  )) <> 3 or (select count(*) from pg_policies
    where schemaname = 'public' and roles = array['authenticated'::name]
    and (tablename, policyname, cmd) in (
      ('student_profiles', 'profile_read_own', 'SELECT'),
      ('student_profiles', 'profile_update_own', 'UPDATE'),
      ('student_progress', 'progress_read_own', 'SELECT')
    )) <> 3 then
    raise exception 'RLS o politicas de cuenta no verificadas';
  end if;

  if has_table_privilege('anon', 'public.student_profiles', 'SELECT')
    or has_table_privilege('anon', 'public.student_progress', 'SELECT')
    or not has_table_privilege('authenticated', 'public.student_profiles', 'SELECT')
    or not has_table_privilege('authenticated', 'public.student_progress', 'SELECT')
    or has_table_privilege('authenticated', 'public.student_progress', 'INSERT,UPDATE,DELETE')
    or has_function_privilege('anon', 'public.can_delete_own_account()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.can_delete_own_account()', 'EXECUTE') then
    raise exception 'Privilegios de cuenta o avance no verificados';
  end if;
end $$;

select format('PASS: cuentas=%s; perfiles=%s; avances=%s; integridad, RLS y privilegios verificados.',
  (select count(*) from auth.users),
  (select count(*) from public.student_profiles),
  (select count(*) from public.student_progress));

rollback;
