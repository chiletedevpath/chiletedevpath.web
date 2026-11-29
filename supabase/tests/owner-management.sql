begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
do $$ begin
  begin perform public.owner_set_student_state('00000000-0000-4000-8000-000000000001','suspended','active','Revision de prueba');
    raise exception 'Student administration accepted';
  exception when insufficient_privilege then null; end;
  begin perform * from public.owner_account_actions(); raise exception 'Student audit read accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1"}',true);
do $$ begin
  begin perform public.owner_set_student_state('00000000-0000-4000-8000-000000000002','active','suspended','Revision de prueba');
    raise exception 'Owner without MFA accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ begin
  begin perform public.owner_set_student_state('00000000-0000-4000-8000-000000000003','active','suspended','Revision de prueba');
    raise exception 'Owner suspension accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.owner_set_student_state('00000000-0000-4000-8000-000000000002','active','suspended','corto');
    raise exception 'Short reason accepted';
  exception when invalid_parameter_value then null; end;
end $$;
select public.owner_set_student_state('00000000-0000-4000-8000-000000000002','active','suspended','Suspension controlada');
do $$ begin
  if (select count(*) from public.owner_account_actions()) <> 1 then raise exception 'Missing audit'; end if;
  begin perform public.owner_set_student_state('00000000-0000-4000-8000-000000000002','active','suspended','Solicitud desactualizada');
    raise exception 'Stale change accepted';
  exception when serialization_failure then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
do $$ begin
  if exists(select 1 from public.student_profiles) then raise exception 'Suspended read accepted'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
select public.owner_set_student_state('00000000-0000-4000-8000-000000000002','suspended','active','Reactivacion controlada');
do $$ begin
  if (select count(*) from public.owner_account_actions()) <> 2 then raise exception 'Reactivation audit missing'; end if;
  begin delete from private.account_actions; raise exception 'Audit deletion accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'PASS: owner MFA, suspension, reactivation, conflicts and protected audit';
