-- Step 3: what the valley needs to know. Nothing existing is removed or rewritten.
-- The category decides the place. Each entry gets one number at each place it has ever stood, for good.

alter table public.categories
  -- Null: this category builds nothing (for example, one that only makes fog).
  add column place text check (place in ('library', 'reading', 'bridge', 'workshop', 'table', 'house', 'path',
    'steps', 'cinema', 'garden', 'lakeside', 'orchard', 'boats', 'tower')),
  add column kind text not null default 'notice' check (kind in ('more', 'less', 'notice')),
  -- Minutes a week. Null means "no target".
  add column weekly_target integer check (weekly_target between 1 and 10080);

-- How many numbers each place has given out. It only ever grows, so a number is never used twice.
create table public.world_places (
  user_id uuid not null references auth.users (id) on delete cascade,
  place text not null,
  given integer not null default 0 check (given >= 0),
  primary key (user_id, place)
);

create table public.world_pieces (
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_id uuid not null references public.activities (id) on delete cascade,
  place text not null,
  piece integer not null check (piece >= 0),
  primary key (activity_id, place),
  unique (user_id, place, piece)
);

alter table public.world_places enable row level security;
alter table public.world_pieces enable row level security;
create policy "own places: read" on public.world_places for select to authenticated using ((select auth.uid()) = user_id);
create policy "own pieces: read" on public.world_pieces for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.world_places, public.world_pieces from anon, authenticated;
grant select on public.world_places, public.world_pieces to authenticated;

-- Gives a number to every activity of a category that has none yet at the category's place.
-- `only_activity` limits it to one activity. Older days come first, so moving a category builds in order.
create function public.give_pieces(owner uuid, of_category uuid, only_activity uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  to_place text;
  first_free integer;
  how_many integer;
begin
  -- "for share": if this category is being moved right now, wait and use its new place.
  select c.place into to_place from public.categories c where c.id = of_category and c.user_id = owner for share;
  if to_place is null then return; end if;

  -- The row lock makes two saves at the same moment wait for each other.
  insert into public.world_places (user_id, place) values (owner, to_place) on conflict do nothing;
  select w.given into first_free from public.world_places w where w.user_id = owner and w.place = to_place for update;

  insert into public.world_pieces (user_id, activity_id, place, piece)
  select owner, a.id, to_place, first_free + (row_number() over (order by a.local_date, a.created_at, a.id))::integer - 1
  from public.activities a
  where a.user_id = owner and a.category_id = of_category
    and (only_activity is null or a.id = only_activity)
    and not exists (select 1 from public.world_pieces p where p.activity_id = a.id and p.place = to_place);
  get diagnostics how_many = row_count;

  if how_many > 0 then
    update public.world_places w set given = w.given + how_many where w.user_id = owner and w.place = to_place;
  end if;
end $$;

create function public.place_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.give_pieces(new.user_id, new.category_id, new.id);
  return null;
end $$;
create trigger activities_place after insert or update of category_id on public.activities
  for each row execute function public.place_activity();

create function public.place_category() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.place is distinct from old.place then perform public.give_pieces(new.user_id, new.id, null); end if;
  return null;
end $$;
create trigger categories_place after update of place on public.categories
  for each row execute function public.place_category();

-- The twelve starting categories, for accounts that already exist. The trigger above numbers their entries, oldest first.
-- A renamed category stays without a place until one is chosen.
update public.categories c set place = s.place, kind = s.kind
from (values ('Studying', 'library', 'notice'), ('Reading', 'reading', 'notice'), ('Work', 'bridge', 'notice'),
  ('Projects', 'workshop', 'notice'), ('Friends', 'table', 'notice'), ('Family', 'house', 'notice'),
  ('Walking', 'path', 'notice'), ('Exercise', 'steps', 'notice'), ('Entertainment', 'cinema', 'notice'),
  ('Chores', 'garden', 'notice'), ('Rest', 'lakeside', 'notice'), ('Social media', null, 'less')) as s (name, place, kind)
where c.name = s.name;

create or replace function public.set_up_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tz text := new.raw_user_meta_data ->> 'time_zone';
begin
  if tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = tz) then
    tz := 'UTC';
  end if;
  insert into public.profiles (user_id, time_zone) values (new.id, tz);
  insert into public.categories (user_id, name, color, world_area, sort_order, place, kind) values
    (new.id, 'Studying',      '#2B6675', 'library',  10, 'library',  'notice'),
    (new.id, 'Work',          '#1F2D27', 'workshop', 20, 'bridge',   'notice'),
    (new.id, 'Projects',      '#DFA126', 'workshop', 30, 'workshop', 'notice'),
    (new.id, 'Walking',       '#5E8C61', 'garden',   40, 'path',     'notice'),
    (new.id, 'Exercise',      '#AE3448', 'garden',   50, 'steps',    'notice'),
    (new.id, 'Friends',       '#C9743A', 'village',  60, 'table',    'notice'),
    (new.id, 'Family',        '#8A4B3C', 'village',  70, 'house',    'notice'),
    (new.id, 'Reading',       '#4E8FA0', 'library',  80, 'reading',  'notice'),
    (new.id, 'Social media',  '#8E9A8B', null,       90, null,       'less'),
    (new.id, 'Entertainment', '#B8863B', 'village', 100, 'cinema',   'notice'),
    (new.id, 'Chores',        '#6B7A6F', null,      110, 'garden',   'notice'),
    (new.id, 'Rest',          '#A9BC9A', 'garden',  120, 'lakeside', 'notice');
  return new;
end $$;

-- Everything the valley draws, in one snapshot. `today` is the user's own date.
-- `entries`: every entry, because each day with one grows a tree. `piece` is empty when its category has no place.
-- `fog`: this month's minutes in each "less" category, and how many of its entries have no minutes. Days without entries add nothing.
create function public.world_data(today date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'entries', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'date', a.local_date, 'text', a.text, 'minutes', a.minutes,
                         'categoryId', a.category_id, 'goal', g.name, 'piece', p.piece) order by p.place, p.piece), '[]'::jsonb)
                from public.activities a
                join public.categories c on c.id = a.category_id and c.user_id = a.user_id
                left join public.world_pieces p on p.activity_id = a.id and p.place = c.place
                left join public.goals g on g.id = a.goal_id and g.user_id = a.user_id
                where a.user_id = (select auth.uid())),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'place', c.place, 'kind', c.kind,
                         'weeklyTarget', c.weekly_target) order by c.sort_order, c.created_at, c.id), '[]'::jsonb)
                   from public.categories c where c.user_id = (select auth.uid())),
    'reach', (select coalesce(jsonb_object_agg(w.place, w.given), '{}'::jsonb)
              from public.world_places w where w.user_id = (select auth.uid()) and w.given > 0),
    'fog', (select coalesce(jsonb_agg(jsonb_build_object('name', f.name, 'minutes', f.minutes, 'withoutMinutes', f.without_minutes, 'weeklyTarget', f.weekly_target) order by f.id), '[]'::jsonb)
            from (select c.id, c.name, c.weekly_target, coalesce(sum(a.minutes), 0)::integer as minutes,
                         (count(a.id) filter (where a.minutes is null))::integer as without_minutes
                  from public.categories c
                  left join public.activities a on a.category_id = c.id and a.user_id = c.user_id
                    and a.local_date >= date_trunc('month', today::timestamp)::date and a.local_date <= today
                  where c.user_id = (select auth.uid()) and c.kind = 'less'
                  group by c.id) f)
  )
$$;

-- The export also carries where everything stands.
create or replace function public.export_data() returns jsonb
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
                   from public.activities a where a.user_id = (select auth.uid())),
    'world_places', (select coalesce(jsonb_agg(to_jsonb(w) order by w.place), '[]'::jsonb)
                     from public.world_places w where w.user_id = (select auth.uid()) and w.given > 0),
    'world_pieces', (select coalesce(jsonb_agg(to_jsonb(p) order by p.place, p.piece), '[]'::jsonb)
                     from public.world_pieces p where p.user_id = (select auth.uid()))
  )
$$;

revoke execute on function public.give_pieces(uuid, uuid, uuid), public.place_activity(), public.place_category(), public.world_data(date)
  from public, anon, authenticated;
grant execute on function public.world_data(date) to authenticated;
