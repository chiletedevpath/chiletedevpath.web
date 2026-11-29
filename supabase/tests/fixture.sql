-- Isolated PostgreSQL fixture: exercises database permissions, not GoTrue or JWT signatures.
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth, public to authenticated, anon;
create table auth.users (
  id uuid primary key,
  email text,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb default '{}'
);
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}')
$$;
create role supabase_auth_admin nologin;
