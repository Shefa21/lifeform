-- Step 1: activity log, categories and goals.
-- Every table has a user_id and Row Level Security.
-- Composite foreign keys (id, user_id) stop a row from pointing at another user's data.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  time_zone text not null default 'UTC',
  world_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text not null default '#2B6675' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  world_area text check (world_area in ('garden', 'library', 'workshop', 'village')),
  hidden boolean not null default false,
  sort_order integer not null default 1000,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index categories_unique_name on public.categories (user_id, lower(btrim(name)));

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  starting_point text not null check (char_length(btrim(starting_point)) between 1 and 1000),
  target text check (char_length(target) <= 1000),
  target_date date,
  status text not null default 'active' check (status in ('active', 'paused', 'finished', 'let_go')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index goals_user on public.goals (user_id);

-- Written only by the trigger below. Needed later for "goals then and now".
create table public.goal_changes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null,
  changed_on date not null,
  field text not null,
  old_value text,
  new_value text,
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade
);
create index goal_changes_goal on public.goal_changes (goal_id, changed_on);
create index goal_changes_user on public.goal_changes (user_id);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2000-01-01'),
  text text not null check (char_length(btrim(text)) between 1 and 300),
  category_id uuid not null,
  -- Null means "not given". It is never guessed.
  minutes integer check (minutes between 1 and 1440),
  goal_id uuid,
  note text check (char_length(note) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- No "on delete" action: a category or goal with activities cannot be deleted.
  foreign key (category_id, user_id) references public.categories (id, user_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id)
);
create index activities_user_date on public.activities (user_id, local_date);
create index activities_category on public.activities (category_id, user_id);
create index activities_goal on public.activities (goal_id, user_id);

-- Row Level Security ---------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.goals enable row level security;
alter table public.goal_changes enable row level security;
alter table public.activities enable row level security;

create policy "own profile: read" on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own profile: update" on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own categories" on public.categories for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own goals" on public.goals for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own goal changes: read" on public.goal_changes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own activities" on public.activities for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-out visitors get nothing. Signed-in users get only what the app needs.
revoke all on public.profiles, public.categories, public.goals, public.goal_changes, public.activities
  from anon, authenticated;
grant select on public.profiles, public.goal_changes to authenticated;
grant update (time_zone, world_enabled) on public.profiles to authenticated;
grant select, insert, update, delete on public.categories, public.goals, public.activities to authenticated;

-- Triggers -------------------------------------------------------------------

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger goals_touch before update on public.goals
  for each row execute function public.touch_updated_at();
create trigger activities_touch before update on public.activities
  for each row execute function public.touch_updated_at();

create function public.check_time_zone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Unknown time zone' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger profiles_check_time_zone before insert or update of time_zone on public.profiles
  for each row execute function public.check_time_zone();

create function public.record_goal_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today date;
  before_row jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  after_row jsonb := to_jsonb(new);
  f text;
begin
  select (now() at time zone p.time_zone)::date into today
    from public.profiles p where p.user_id = new.user_id;
  foreach f in array array['name', 'starting_point', 'target', 'target_date', 'status'] loop
    if (before_row ->> f) is distinct from (after_row ->> f) then
      insert into public.goal_changes (user_id, goal_id, changed_on, field, old_value, new_value)
      values (new.user_id, new.id, coalesce(today, (now() at time zone 'UTC')::date),
              f, before_row ->> f, after_row ->> f);
    end if;
  end loop;
  return null;
end $$;

create trigger goals_record_change after insert or update on public.goals
  for each row execute function public.record_goal_change();

-- A new account gets a profile and the starting categories.
create function public.set_up_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tz text := new.raw_user_meta_data ->> 'time_zone';
begin
  if tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = tz) then
    tz := 'UTC';
  end if;
  insert into public.profiles (user_id, time_zone) values (new.id, tz);
  insert into public.categories (user_id, name, color, world_area, sort_order) values
    (new.id, 'Studying',      '#2B6675', 'library',  10),
    (new.id, 'Work',          '#1F2D27', 'workshop', 20),
    (new.id, 'Projects',      '#DFA126', 'workshop', 30),
    (new.id, 'Walking',       '#5E8C61', 'garden',   40),
    (new.id, 'Exercise',      '#AE3448', 'garden',   50),
    (new.id, 'Friends',       '#C9743A', 'village',  60),
    (new.id, 'Family',        '#8A4B3C', 'village',  70),
    (new.id, 'Reading',       '#4E8FA0', 'library',  80),
    (new.id, 'Social media',  '#8E9A8B', null,       90),
    (new.id, 'Entertainment', '#B8863B', 'village', 100),
    (new.id, 'Chores',        '#6B7A6F', null,      110),
    (new.id, 'Rest',          '#A9BC9A', 'garden',  120);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.set_up_new_user();

-- Queries --------------------------------------------------------------------
-- All run as the signed-in user, so Row Level Security applies to them.

create view public.goal_totals with (security_invoker = true) as
  select g.id as goal_id,
         count(a.id)::integer as activity_count,
         coalesce(sum(a.minutes), 0)::integer as total_minutes,
         (count(a.id) filter (where a.minutes is null))::integer as without_minutes
  from public.goals g
  left join public.activities a on a.goal_id = g.id and a.user_id = g.user_id
  group by g.id;

create view public.category_counts with (security_invoker = true) as
  select c.id as category_id, count(a.id)::integer as activity_count
  from public.categories c
  left join public.activities a on a.category_id = c.id and a.user_id = c.user_id
  group by c.id;

-- The latest entry for each distinct text, newest first. Used for suggestions.
create function public.past_activities(max_rows integer default 300)
returns table (text text, category_id uuid, minutes integer, goal_id uuid)
language sql stable security invoker set search_path = '' as $$
  select p.text, p.category_id, p.minutes, p.goal_id
  from (
    select distinct on (lower(btrim(a.text)))
           a.text, a.category_id, a.minutes, a.goal_id, a.local_date, a.created_at, a.id
    from public.activities a
    where a.user_id = (select auth.uid())
    order by lower(btrim(a.text)), a.local_date desc, a.created_at desc, a.id
  ) p
  order by p.local_date desc, p.created_at desc, p.id
  limit least(greatest(max_rows, 0), 1000)
$$;

-- Everything the user owns, in one consistent snapshot.
create function public.export_data() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'format', 'lifeform-export',
    'version', 1,
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.user_id = (select auth.uid())),
    'categories', (select coalesce(jsonb_agg(to_jsonb(c) order by c.sort_order, c.created_at, c.id), '[]'::jsonb)
                   from public.categories c where c.user_id = (select auth.uid())),
    'goals', (select coalesce(jsonb_agg(to_jsonb(g) order by g.created_at, g.id), '[]'::jsonb)
              from public.goals g where g.user_id = (select auth.uid())),
    'goal_changes', (select coalesce(jsonb_agg(to_jsonb(h) order by h.id), '[]'::jsonb)
                     from public.goal_changes h where h.user_id = (select auth.uid())),
    'activities', (select coalesce(jsonb_agg(to_jsonb(a) order by a.local_date, a.created_at, a.id), '[]'::jsonb)
                   from public.activities a where a.user_id = (select auth.uid()))
  )
$$;

revoke all on public.goal_totals, public.category_counts from anon, authenticated;
grant select on public.goal_totals, public.category_counts to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.past_activities(integer), public.export_data() to authenticated;
