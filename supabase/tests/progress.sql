update private.account_states set state='active';

begin;
set local role anon;
do $$ begin
  if not exists(select 1 from public.learning_activities where activity_id='fundamentals-input-process-output' and version=1) then raise exception 'Public catalog unavailable'; end if;
  begin perform * from public.student_progress; raise exception 'Anonymous progress read accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.save_activity_progress('fundamentals-input-process-output',1,'identify','in_progress',0,'10000000-0000-4000-8000-000000000001');
    raise exception 'Anonymous progress write accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
do $$ declare saved public.student_progress; begin
  saved := public.save_activity_progress('fundamentals-input-process-output',1,'identify','in_progress',0,'10000000-0000-4000-8000-000000000001');
  if saved.revision <> 1 or saved.user_id <> auth.uid() or saved.reporting <> 'self_reported' then raise exception 'Incorrect initial progress'; end if;
  saved := public.save_activity_progress('fundamentals-input-process-output',1,'identify','in_progress',0,'10000000-0000-4000-8000-000000000001');
  if saved.revision <> 1 then raise exception 'Retry duplicated progress'; end if;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',1,'check','in_progress',0,'10000000-0000-4000-8000-000000000001');
    raise exception 'Conflicting request ID accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',1,'check','in_progress',0,'10000000-0000-4000-8000-000000000002');
    raise exception 'Stale revision accepted';
  exception when serialization_failure then null; end;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',1,'explain','verified',1,'10000000-0000-4000-8000-000000000002');
    raise exception 'Forged assessment accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',1,'unknown','in_progress',1,'10000000-0000-4000-8000-000000000002');
    raise exception 'Unknown checkpoint accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',999,'identify','in_progress',0,'10000000-0000-4000-8000-000000000002');
    raise exception 'Unknown version accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',1,'identify','completed',1,'10000000-0000-4000-8000-000000000002');
    raise exception 'Completion at wrong checkpoint accepted';
  exception when invalid_parameter_value then null; end;
  begin update public.student_progress set state='completed'; raise exception 'Direct write accepted';
  exception when insufficient_privilege then null; end;
  begin insert into public.student_progress(user_id) values(auth.uid()); raise exception 'Direct insert accepted';
  exception when insufficient_privilege then null; end;
  begin delete from public.student_progress; raise exception 'Direct deletion accepted';
  exception when insufficient_privilege then null; end;
  saved := public.save_activity_progress('fundamentals-input-process-output',1,'check','in_progress',1,'10000000-0000-4000-8000-000000000002');
  if saved.revision <> 2 then raise exception 'Second revision missing'; end if;
  saved := public.save_activity_progress('fundamentals-input-process-output',1,'explain','completed',2,'10000000-0000-4000-8000-000000000003');
  if saved.revision <> 3 or saved.completed_at is null then raise exception 'Completion not recorded'; end if;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',1,'identify','in_progress',3,'10000000-0000-4000-8000-000000000004');
    raise exception 'Regression accepted';
  exception when invalid_parameter_value then null; end;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
do $$ declare saved public.student_progress; begin
  if exists(select 1 from public.student_progress) then raise exception 'B can read A progress'; end if;
  if (select count(*) from public.student_profiles) <> 1 then raise exception 'B profile isolation failed'; end if;
  saved := public.save_activity_progress('fundamentals-input-process-output',1,'identify','in_progress',0,'10000000-0000-4000-8000-000000000001');
  if saved.user_id <> auth.uid() or saved.revision <> 1 then raise exception 'B inherited A progress'; end if;
  if (select count(*) from public.student_progress) <> 1 then raise exception 'B row isolation failed'; end if;
  begin perform * from public.owner_student_directory(); raise exception 'B gained administration';
  exception when insufficient_privilege then null; end;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
do $$ begin
  if (select count(*) from public.student_progress) <> 1 then raise exception 'A sees B progress'; end if;
  if (select state from public.student_progress) <> 'completed' then raise exception 'A progress was overwritten'; end if;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ begin
  if exists(select 1 from public.student_progress) then raise exception 'Owner can read private student progress'; end if;
end $$;
rollback;

update private.account_states set state='suspended' where user_id='00000000-0000-4000-8000-000000000001';
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
do $$ begin
  if exists(select 1 from public.student_progress) then raise exception 'Suspended progress visible'; end if;
  begin
    perform public.save_activity_progress('fundamentals-input-process-output',1,'explain','completed',3,'10000000-0000-4000-8000-000000000005');
    raise exception 'Suspended progress write accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

begin;
delete from auth.users where id='00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists(select 1 from public.student_progress where user_id='00000000-0000-4000-8000-000000000002') then raise exception 'Deletion left progress'; end if;
  if (select count(*) from public.student_progress) <> 1 then raise exception 'Deletion affected another student'; end if;
end $$;
rollback;
select 'PASS: two-student isolation, owner separation, idempotence, revisions, validation, suspension and deletion' as result;
