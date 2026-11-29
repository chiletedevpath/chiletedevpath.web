begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table private.account_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state text not null default 'active' check (state in ('active', 'suspended'))
);
create table private.platform_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  assigned_at timestamptz not null default now()
);
alter table private.account_states enable row level security;
alter table private.platform_owner enable row level security;
revoke all on private.account_states, private.platform_owner from public, anon, authenticated;

create table public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (
    char_length(display_name) between 2 and 60 and display_name = btrim(display_name)
  ),
  created_at timestamptz not null default now()
);
alter table public.student_profiles enable row level security;
revoke all on public.student_profiles from public, anon, authenticated;
grant select on public.student_profiles to authenticated;
grant update (display_name) on public.student_profiles to authenticated;

create function private.has_active_account() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join private.account_states s on s.user_id = u.id
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null and s.state = 'active'
  );
$$;
revoke all on function private.has_active_account() from public, anon, authenticated;
grant execute on function private.has_active_account() to authenticated;

create function private.is_platform_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_active_account()
    and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (select 1 from private.platform_owner o where o.user_id = (select auth.uid()));
$$;
revoke all on function private.is_platform_owner() from public, anon, authenticated;
grant execute on function private.is_platform_owner() to authenticated;

create policy profile_read_own on public.student_profiles
for select to authenticated
using (user_id = (select auth.uid()) and (select private.has_active_account()));
create policy profile_update_own on public.student_profiles
for update to authenticated
using (user_id = (select auth.uid()) and (select private.has_active_account()))
with check (user_id = (select auth.uid()) and (select private.has_active_account()));

create function private.create_student_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  chosen_name text := btrim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
begin
  if char_length(chosen_name) not between 2 and 60 then chosen_name := 'Estudiante'; end if;
  insert into private.account_states(user_id) values (new.id);
  insert into public.student_profiles(user_id, display_name) values (new.id, chosen_name);
  return new;
end;
$$;
revoke all on function private.create_student_account() from public, anon, authenticated;
create trigger create_student_account after insert on auth.users
for each row execute function private.create_student_account();

create function public.owner_student_directory()
returns table(user_id uuid, display_name text, email text, created_at timestamptz, state text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_owner() then
    raise exception 'Administrative access denied' using errcode = '42501';
  end if;
  return query
    select p.user_id, p.display_name, u.email::text, p.created_at, s.state
    from public.student_profiles p
    join auth.users u on u.id = p.user_id
    join private.account_states s on s.user_id = p.user_id
    where u.email_confirmed_at is not null
      and not exists (select 1 from private.platform_owner o where o.user_id = p.user_id)
    order by p.created_at, p.user_id limit 100;
end;
$$;
revoke all on function public.owner_student_directory() from public, anon, authenticated;
grant execute on function public.owner_student_directory() to authenticated;

commit;
