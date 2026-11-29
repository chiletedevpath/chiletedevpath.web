begin;
insert into public.learning_activities values (
  'programming-variables', 1, 'Variables y cambios de estado', 'Variables and state changes',
  '/acceso/', array['read','compare'], true
);
update public.learning_content
set body = jsonb_set(body, '{reporting}', to_jsonb(case when language = 'es'
  then 'Avance declarado por ti; no es una evaluación automática.'
  else 'Self-reported progress; not an automated assessment.' end))
where activity_id = 'programming-variables' and version = 1;
commit;
