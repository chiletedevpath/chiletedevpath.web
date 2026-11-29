begin;
create function public.can_delete_own_account() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null)
    and not exists(select 1 from private.platform_owner where user_id = auth.uid());
$$;
revoke all on function public.can_delete_own_account() from public, anon, authenticated;
grant execute on function public.can_delete_own_account() to authenticated;
commit;
