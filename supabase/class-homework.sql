-- Coding site (coding.haiedutech.com): homework, feedback, sessions taught and private student notes for a class.
-- Safe to run more than once. Only new tables and one new column; nothing existing is changed.

-- 1. Homework a teacher sets for a class (or for some of its students).
create table if not exists public.codelab_homework (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.codelab_classes(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  note text check (note is null or char_length(note) <= 1000),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  assign_to uuid[],                       -- null: the whole class
  due_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists codelab_homework_class on public.codelab_homework (class_id, created_at desc);

-- 2. The teacher's words on one student's homework.
create table if not exists public.codelab_homework_feedback (
  homework_id uuid not null references public.codelab_homework(id) on delete cascade,
  user_id uuid not null,
  comment text not null default '' check (char_length(comment) <= 1000),
  stars smallint check (stars is null or stars between 1 and 5),
  seen_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (homework_id, user_id)
);
create index if not exists codelab_homework_feedback_user on public.codelab_homework_feedback (user_id);

-- 3. The class diary: what was taught on a day and who was there. Teacher only.
create table if not exists public.codelab_class_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.codelab_classes(id) on delete cascade,
  held_on date not null,
  topic text not null check (char_length(topic) between 1 and 200),
  note text check (note is null or char_length(note) <= 2000),
  present uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists codelab_class_sessions_class on public.codelab_class_sessions (class_id, held_on desc);

-- 4. A teacher's private note on a student. The student never sees it.
create table if not exists public.codelab_student_notes (
  class_id uuid not null references public.codelab_classes(id) on delete cascade,
  user_id uuid not null,
  note text not null check (char_length(note) between 1 and 2000),
  updated_at timestamptz not null default now(),
  primary key (class_id, user_id)
);

-- 5. When the class meets, shown on the class page (for example "Saturday 10:00").
alter table public.codelab_classes add column if not exists schedule text check (schedule is null or char_length(schedule) <= 80);

-- Is the signed-in user a student of this class?
create or replace function public.codelab_is_class_member(p_class uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.codelab_class_members m where m.class_id = p_class and m.user_id = (select auth.uid()));
$$;
-- Is the signed-in user the teacher of the class this homework belongs to?
create or replace function public.codelab_is_homework_teacher(p_homework uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.codelab_homework h join public.codelab_classes c on c.id = h.class_id
                 where h.id = p_homework and c.teacher_id = (select auth.uid()));
$$;
-- The student has read the feedback (students cannot change anything else about it).
create or replace function public.codelab_feedback_seen(p_homework uuid)
returns void language sql security definer set search_path to '' as $$
  update public.codelab_homework_feedback set seen_at = now()
  where homework_id = p_homework and user_id = (select auth.uid()) and seen_at is null;
$$;

revoke all on public.codelab_homework, public.codelab_homework_feedback, public.codelab_class_sessions, public.codelab_student_notes from anon, authenticated;
grant select, insert, update, delete on public.codelab_homework, public.codelab_homework_feedback, public.codelab_class_sessions, public.codelab_student_notes to authenticated;
grant all on public.codelab_homework, public.codelab_homework_feedback, public.codelab_class_sessions, public.codelab_student_notes to service_role;
alter table public.codelab_homework enable row level security;
alter table public.codelab_homework_feedback enable row level security;
alter table public.codelab_class_sessions enable row level security;
alter table public.codelab_student_notes enable row level security;

drop policy if exists "teacher manages homework" on public.codelab_homework;
create policy "teacher manages homework" on public.codelab_homework for all to authenticated
  using (public.codelab_is_class_teacher(class_id)) with check (public.codelab_is_class_teacher(class_id));
drop policy if exists "student sees own homework" on public.codelab_homework;
create policy "student sees own homework" on public.codelab_homework for select to authenticated
  using (public.codelab_is_class_member(class_id) and (assign_to is null or (select auth.uid()) = any (assign_to)));

drop policy if exists "teacher manages feedback" on public.codelab_homework_feedback;
create policy "teacher manages feedback" on public.codelab_homework_feedback for all to authenticated
  using (public.codelab_is_homework_teacher(homework_id)) with check (public.codelab_is_homework_teacher(homework_id));
drop policy if exists "student reads own feedback" on public.codelab_homework_feedback;
create policy "student reads own feedback" on public.codelab_homework_feedback for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "teacher manages sessions" on public.codelab_class_sessions;
create policy "teacher manages sessions" on public.codelab_class_sessions for all to authenticated
  using (public.codelab_is_class_teacher(class_id)) with check (public.codelab_is_class_teacher(class_id));
drop policy if exists "teacher manages notes" on public.codelab_student_notes;
create policy "teacher manages notes" on public.codelab_student_notes for all to authenticated
  using (public.codelab_is_class_teacher(class_id)) with check (public.codelab_is_class_teacher(class_id));

-- A student who leaves a class (or is removed, or deletes their data) takes the teacher's words about them away too.
create or replace function public.codelab_member_left()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  delete from public.codelab_student_notes where class_id = old.class_id and user_id = old.user_id;
  delete from public.codelab_homework_feedback f using public.codelab_homework h
    where f.homework_id = h.id and h.class_id = old.class_id and f.user_id = old.user_id;
  update public.codelab_class_sessions set present = array_remove(present, old.user_id)
    where class_id = old.class_id and old.user_id = any (present);
  return old;
end;
$$;
drop trigger if exists codelab_member_left on public.codelab_class_members;
create trigger codelab_member_left after delete on public.codelab_class_members
  for each row execute function public.codelab_member_left();

revoke all on function public.codelab_is_class_member(uuid), public.codelab_is_homework_teacher(uuid), public.codelab_feedback_seen(uuid), public.codelab_member_left() from public, anon, authenticated;
grant execute on function public.codelab_is_class_member(uuid), public.codelab_is_homework_teacher(uuid), public.codelab_feedback_seen(uuid) to authenticated;
