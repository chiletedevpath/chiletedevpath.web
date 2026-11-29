begin;

create table private.account_actions (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  target_id uuid not null,
  previous_state text not null,
  new_state text not null,
  reason text not null check (char_length(reason) between 10 and 300),
  created_at timestamptz not null default now()
);
alter table private.account_actions enable row level security;
revoke all on private.account_actions from public, anon, authenticated;

create function public.owner_set_student_state(
  target_user_id uuid, expected_state text, new_state text, change_reason text
) returns void language plpgsql security definer set search_path = '' as $$
declare current_state text;
begin
  if not private.is_platform_owner() then
    raise exception 'Administrative access denied' using errcode = '42501';
  end if;
  if new_state not in ('active', 'suspended') or new_state is null
    or expected_state not in ('active', 'suspended') or expected_state is null
    or change_reason is null or char_length(btrim(change_reason)) not between 10 and 300
    or change_reason ~ '[[:cntrl:]]' then
    raise exception 'Invalid state change' using errcode = '22023';
  end if;
  if exists(select 1 from private.platform_owner where user_id = target_user_id) then
    raise exception 'Owner cannot be changed' using errcode = '42501';
  end if;
  select s.state into current_state from private.account_states s
    join auth.users u on u.id = s.user_id
    where s.user_id = target_user_id and u.email_confirmed_at is not null
    for update of s;
  if not found then raise exception 'Student not found' using errcode = '22023'; end if;
  if current_state <> expected_state then
    raise exception 'State changed; reload' using errcode = '40001';
  end if;
  if current_state = new_state then return; end if;
  update private.account_states set state = new_state where user_id = target_user_id;
  insert into private.account_actions(actor_id, target_id, previous_state, new_state, reason)
    values(auth.uid(), target_user_id, current_state, new_state, btrim(change_reason));
end;
$$;
revoke all on function public.owner_set_student_state(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.owner_set_student_state(uuid,text,text,text) to authenticated;

create function public.owner_account_actions()
returns table(id bigint, actor_id uuid, target_id uuid, previous_state text,
  new_state text, reason text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_owner() then
    raise exception 'Administrative access denied' using errcode = '42501';
  end if;
  return query select a.id, a.actor_id, a.target_id, a.previous_state,
    a.new_state, a.reason, a.created_at from private.account_actions a
    order by a.id desc limit 100;
end;
$$;
revoke all on function public.owner_account_actions() from public, anon, authenticated;
grant execute on function public.owner_account_actions() to authenticated;
commit;
