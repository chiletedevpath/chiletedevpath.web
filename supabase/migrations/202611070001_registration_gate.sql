begin;
create table private.registration_allowlist (
  email text primary key check (email = lower(btrim(email)) and position('@' in email) > 1),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table private.registration_allowlist enable row level security;
revoke all on private.registration_allowlist from public, anon, authenticated;

create function public.before_student_registration(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from private.registration_allowlist a
    where a.email = lower(btrim(event->'user'->>'email')) and a.expires_at > now()) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403,
    'message', 'El registro de pruebas no está disponible para este correo.'));
end;
$$;
revoke all on function public.before_student_registration(jsonb) from public, anon, authenticated;
grant execute on function public.before_student_registration(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;
commit;
