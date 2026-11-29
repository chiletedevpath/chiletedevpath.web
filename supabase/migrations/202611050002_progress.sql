begin;

create table public.learning_activities (
  activity_id text not null,
  version integer not null check (version > 0),
  title_es text not null,
  title_en text not null,
  path text not null,
  checkpoints text[] not null,
  enabled boolean not null default false,
  primary key(activity_id, version)
);
alter table public.learning_activities enable row level security;
revoke all on public.learning_activities from public, anon, authenticated;
grant select on public.learning_activities to anon, authenticated;
create policy published_activities on public.learning_activities
for select to anon, authenticated using (enabled);

insert into public.learning_activities values (
  'fundamentals-input-process-output', 1,
  'Del dato a una conclusión', 'From data to a conclusion',
  '/ruta/software/fundamentos/entrada-proceso-salida/',
  array['identify','check','compare','explain'], true
);

create table public.student_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_id text not null,
  activity_version integer not null,
  state text not null check (state in ('in_progress','completed')),
  checkpoint text not null,
  revision bigint not null check (revision > 0),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  reporting text not null default 'self_reported' check (reporting = 'self_reported'),
  last_request_id uuid not null,
  last_payload jsonb not null,
  primary key (user_id, activity_id, activity_version),
  foreign key (activity_id, activity_version) references public.learning_activities(activity_id,version),
  check ((state = 'completed') = (completed_at is not null))
);
alter table public.student_progress enable row level security;
revoke all on public.student_progress from public, anon, authenticated;
grant select on public.student_progress to authenticated;
create policy progress_read_own on public.student_progress
for select to authenticated
using (user_id = (select auth.uid()) and (select private.has_active_account()));

-- Completion is a learner-reported milestone, not a server-graded assessment.
create function public.save_activity_progress(
  p_activity_id text,
  p_version integer,
  p_checkpoint text,
  p_state text,
  p_expected_revision bigint,
  p_request_id uuid
) returns public.student_progress
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  actor_state text;
  activity public.learning_activities%rowtype;
  current_progress public.student_progress%rowtype;
  payload jsonb;
  checkpoint_rank integer;
  stamp timestamptz;
begin
  if actor is null then raise exception 'Access denied' using errcode = '42501'; end if;
  -- Serialize writes for this account, without permitting edits to its state.
  select s.state into actor_state from private.account_states s where s.user_id=actor for update;
  if actor_state is distinct from 'active' or not exists (
    select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null
  ) then raise exception 'Access denied' using errcode = '42501'; end if;
  stamp := clock_timestamp();

  if p_request_id is null or p_expected_revision is null or p_expected_revision < 0
    or p_state is null or p_state not in ('in_progress','completed')
    then raise exception 'Invalid progress request' using errcode = '22023'; end if;
  select * into activity from public.learning_activities
    where activity_id=p_activity_id and version=p_version and enabled;
  if not found then raise exception 'Unknown activity version' using errcode = '22023'; end if;
  checkpoint_rank := array_position(activity.checkpoints,p_checkpoint);
  if checkpoint_rank is null or (p_state='completed' and checkpoint_rank <> cardinality(activity.checkpoints))
    then raise exception 'Invalid checkpoint' using errcode = '22023'; end if;
  payload := jsonb_build_object('checkpoint',p_checkpoint,'state',p_state,'expected_revision',p_expected_revision);

  select * into current_progress from public.student_progress
    where user_id=actor and activity_id=p_activity_id and activity_version=p_version;
  if found then
    if current_progress.last_request_id=p_request_id then
      if current_progress.last_payload <> payload then
        raise exception 'Request ID reused with different data' using errcode = '22023';
      end if;
      return current_progress;
    end if;
    if current_progress.revision <> p_expected_revision then
      raise exception 'Progress changed; reload before saving' using errcode = '40001';
    end if;
    if checkpoint_rank < array_position(activity.checkpoints,current_progress.checkpoint)
      or (current_progress.state='completed' and p_state <> 'completed') then
      raise exception 'Progress cannot regress' using errcode = '22023';
    end if;
    update public.student_progress set
      checkpoint=p_checkpoint, state=p_state, revision=revision+1, updated_at=stamp,
      completed_at=case when p_state='completed' then coalesce(completed_at,stamp) else null end,
      last_request_id=p_request_id, last_payload=payload
      where user_id=actor and activity_id=p_activity_id and activity_version=p_version
      returning * into current_progress;
  else
    if p_expected_revision <> 0 then
      raise exception 'Progress changed; reload before saving' using errcode = '40001';
    end if;
    insert into public.student_progress (
      user_id,activity_id,activity_version,state,checkpoint,revision,started_at,updated_at,
      completed_at,last_request_id,last_payload
    ) values (
      actor,p_activity_id,p_version,p_state,p_checkpoint,1,stamp,stamp,
      case when p_state='completed' then stamp else null end,p_request_id,payload
    ) returning * into current_progress;
  end if;
  return current_progress;
end;
$$;
revoke all on function public.save_activity_progress(text,integer,text,text,bigint,uuid) from public, anon, authenticated;
grant execute on function public.save_activity_progress(text,integer,text,text,bigint,uuid) to authenticated;

commit;
