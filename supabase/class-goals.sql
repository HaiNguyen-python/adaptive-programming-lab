-- Cooperative class goals (js/features/class-goals-core.js). Run once in the SQL editor of the database the app
-- uses (the HaiEduTech project, see supabase/README.md), or add it as a migration in the HaiEduTech repository.
-- Until this exists the app shows no class goals (members) and one quiet line (teachers); nothing breaks.
--
-- What it stores: per class, one goal (kind and number). Per member and week, three small counts the member's app
-- sends: memory checks answered, lessons finished, days with learning. Members get back only the class total, how
-- many people helped and their own part. Nobody can read another member's counts (RLS on, no policies; only the
-- functions below, which check membership with auth.uid()).
--
-- Check before running: codelab_classes.id is assumed to be uuid. If it is another type (for example bigint),
-- change "uuid" in the three places marked <class id type>.

create table if not exists public.codelab_class_goals (
  class_id uuid primary key references public.codelab_classes(id) on delete cascade,   -- <class id type>
  metric text not null check (metric in ('checks', 'lessons', 'days')),
  target integer not null check (target between 1 and 100000),
  set_at timestamptz not null default now()
);

create table if not exists public.codelab_class_goal_parts (
  class_id uuid not null references public.codelab_classes(id) on delete cascade,      -- <class id type>
  user_id uuid not null references auth.users(id) on delete cascade,
  week date not null,                                  -- Monday (UTC) of the week
  checks integer not null default 0 check (checks between 0 and 5000),
  lessons integer not null default 0 check (lessons between 0 and 1000),
  days integer not null default 0 check (days between 0 and 7),
  updated_at timestamptz not null default now(),
  primary key (class_id, user_id, week)
);
create index if not exists codelab_class_goal_parts_week on public.codelab_class_goal_parts (class_id, week);

alter table public.codelab_class_goals enable row level security;       -- no policies: only through the functions
alter table public.codelab_class_goal_parts enable row level security;  -- no policies: only through the functions

-- The teacher sets or changes the goal. p_metric or p_target null (or p_target < 1) removes it.
create or replace function public.codelab_set_class_goal(p_class uuid, p_metric text, p_target integer)  -- <class id type>
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from codelab_classes c where c.id = p_class and c.teacher_id = auth.uid()) then
    raise exception 'Only the teacher of this class can set its goal.';
  end if;
  if p_metric is null or p_target is null or p_target < 1 then
    delete from codelab_class_goals where class_id = p_class;
    return;
  end if;
  if p_metric not in ('checks', 'lessons', 'days') then raise exception 'Unknown kind of goal.'; end if;
  insert into codelab_class_goals (class_id, metric, target, set_at)
  values (p_class, p_metric, least(p_target, 100000), now())
  on conflict (class_id) do update set metric = excluded.metric, target = excluded.target, set_at = now();
end $$;

-- A member sends their own counts for this week and gets the goals of all their classes that have one.
-- Counts for any other week are not stored (the goals are still returned).
create or replace function public.codelab_class_goal_sync(p_week date, p_checks integer, p_lessons integer, p_days integer)
returns table (class_id uuid, class_name text, metric text, target integer, total integer, helpers integer, members integer, mine integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  w date := (date_trunc('week', now() at time zone 'utc'))::date;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if p_week = w then
    insert into codelab_class_goal_parts as p (class_id, user_id, week, checks, lessons, days, updated_at)
    select m.class_id, me, w,
           least(greatest(coalesce(p_checks, 0), 0), 5000),
           least(greatest(coalesce(p_lessons, 0), 0), 1000),
           least(greatest(coalesce(p_days, 0), 0), 7),
           now()
    from codelab_class_members m join codelab_class_goals g on g.class_id = m.class_id
    where m.user_id = me
    on conflict on constraint codelab_class_goal_parts_pkey do update
      set checks = excluded.checks, lessons = excluded.lessons, days = excluded.days, updated_at = now();
  end if;
  return query
    select g.class_id, c.name::text, g.metric, g.target,
      coalesce(sum(case g.metric when 'checks' then p.checks when 'lessons' then p.lessons else p.days end), 0)::integer,
      (count(*) filter (where (case g.metric when 'checks' then p.checks when 'lessons' then p.lessons else p.days end) > 0))::integer,
      (select count(*) from codelab_class_members x where x.class_id = g.class_id)::integer,
      coalesce(max(case when p.user_id = me then (case g.metric when 'checks' then p.checks when 'lessons' then p.lessons else p.days end) end), 0)::integer
    from codelab_class_goals g
    join codelab_classes c on c.id = g.class_id
    join codelab_class_members mm on mm.class_id = g.class_id and mm.user_id = me
    left join codelab_class_members cm on cm.class_id = g.class_id
    left join codelab_class_goal_parts p on p.class_id = g.class_id and p.user_id = cm.user_id and p.week = w
    group by g.class_id, c.name, g.metric, g.target;
end $$;

-- The goal of one class and the shared progress, for its teacher (or a member). No row when no goal is set.
create or replace function public.codelab_class_goal_status(p_class uuid)   -- <class id type>
returns table (metric text, target integer, total integer, helpers integer, members integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  w date := (date_trunc('week', now() at time zone 'utc'))::date;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from codelab_classes c where c.id = p_class and c.teacher_id = me)
     and not exists (select 1 from codelab_class_members m where m.class_id = p_class and m.user_id = me) then
    raise exception 'Not your class.';
  end if;
  return query
    select g.metric, g.target,
      coalesce(sum(case g.metric when 'checks' then p.checks when 'lessons' then p.lessons else p.days end), 0)::integer,
      (count(*) filter (where (case g.metric when 'checks' then p.checks when 'lessons' then p.lessons else p.days end) > 0))::integer,
      (select count(*) from codelab_class_members x where x.class_id = g.class_id)::integer
    from codelab_class_goals g
    left join codelab_class_members cm on cm.class_id = g.class_id
    left join codelab_class_goal_parts p on p.class_id = g.class_id and p.user_id = cm.user_id and p.week = w
    where g.class_id = p_class
    group by g.class_id, g.metric, g.target;
end $$;

revoke all on function public.codelab_set_class_goal(uuid, text, integer) from public, anon;
revoke all on function public.codelab_class_goal_sync(date, integer, integer, integer) from public, anon;
revoke all on function public.codelab_class_goal_status(uuid) from public, anon;
grant execute on function public.codelab_set_class_goal(uuid, text, integer) to authenticated;
grant execute on function public.codelab_class_goal_sync(date, integer, integer, integer) to authenticated;
grant execute on function public.codelab_class_goal_status(uuid) to authenticated;

-- "Delete my data" (codelab_delete_my_data) should also remove the member's counts. Add this line to its body:
--   delete from public.codelab_class_goal_parts where user_id = auth.uid();
-- (Deleting the whole account already removes them through the foreign key to auth.users.)
