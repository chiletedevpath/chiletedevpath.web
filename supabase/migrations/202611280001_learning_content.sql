begin;

-- Content is absent from the public Astro build. RLS remains authoritative.
create table public.learning_content (
  activity_id text not null,
  version integer not null check (version > 0),
  language text not null check (language in ('es', 'en')),
  module_id text not null,
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  enabled boolean not null default false,
  primary key (activity_id, version, language)
);
alter table public.learning_content enable row level security;
revoke all on public.learning_content from public, anon, authenticated;
grant select on public.learning_content to authenticated;
create policy active_student_content on public.learning_content
for select to authenticated
using (enabled and (select private.has_active_account()));

insert into public.learning_content values (
  'programming-variables', 1, 'es', 'programacion-basica',
  '{"title":"Variables y cambios de estado","objective":"Distingue el valor inicial de una variable del valor que tiene después de una asignación.","code":"int disponibles = 8;\nint prestados = 3;\ndisponibles = disponibles - prestados;\nSystem.out.println(disponibles);","questions":["¿Qué valor imprime el programa?","¿Cambia prestados cuando se actualiza disponibles?","Si se devuelven dos unidades, ¿qué asignación escribirías?"],"explanation":"La salida es 5. La asignación actualiza disponibles, no prestados. Para registrar la devolución: disponibles = disponibles + 2;.","reporting":"Sin guardado de avance en esta práctica."}'::jsonb,
  true
), (
  'programming-variables', 1, 'en', 'programacion-basica',
  '{"title":"Variables and state changes","objective":"Distinguish a variable initial value from its value after assignment.","code":"int available = 8;\nint borrowed = 3;\navailable = available - borrowed;\nSystem.out.println(available);","questions":["Which value does the program print?","Does borrowed change when available is updated?","If two units are returned, which assignment would you write?"],"explanation":"The output is 5. Assignment updates available, not borrowed. To record the return: available = available + 2;.","reporting":"Progress saving is not available for this practice."}'::jsonb,
  true
);

commit;
