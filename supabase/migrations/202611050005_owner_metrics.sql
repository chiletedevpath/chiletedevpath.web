begin;

create function public.owner_learning_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.is_platform_owner() then
    raise exception 'Administrative access denied' using errcode = '42501';
  end if;
  with students as (
    select u.id, s.state from auth.users u
    join private.account_states s on s.user_id = u.id
    where u.email_confirmed_at is not null
      and not exists(select 1 from private.platform_owner o where o.user_id = u.id)
  ), progress as (
    select p.* from public.student_progress p join students s on s.id = p.user_id
  )
  select jsonb_build_object(
    'confirmed_students', (select count(*) from students),
    'active_students', (select count(*) from students where state = 'active'),
    'suspended_students', (select count(*) from students where state = 'suspended'),
    'students_with_progress', (select count(distinct user_id) from progress),
    'students_updated_30d', (select count(distinct user_id) from progress
      where updated_at >= now() - interval '30 days' and updated_at <= now()),
    'started_records', (select count(*) from progress),
    'completed_records', (select count(*) from progress where state = 'completed'),
    'snapshot_at', now()
  ) into result;
  return result;
end;
$$;
revoke all on function public.owner_learning_metrics() from public, anon, authenticated;
grant execute on function public.owner_learning_metrics() to authenticated;

commit;
