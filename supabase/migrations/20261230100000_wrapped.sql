-- Step 2: Wrapped. Every number on a Wrapped screen comes from these functions.
-- Minutes that were not given stay out of every sum and are counted as "without_minutes".

-- The months that have at least one activity. The app works out half-years and years from these.
create function public.wrapped_months()
returns table (month date)
language sql stable security invoker set search_path = '' as $$
  select distinct date_trunc('month', a.local_date)::date
  from public.activities a
  where a.user_id = (select auth.uid())
  order by 1 desc
$$;

create function public.wrapped(start_date date, end_date date, previous_start date, previous_end date)
returns jsonb
language sql stable security invoker set search_path = '' as $$
with
mine as (
  select a.* from public.activities a
  where a.user_id = (select auth.uid()) and a.local_date between start_date and end_date
),
before as (
  select a.* from public.activities a
  where a.user_id = (select auth.uid()) and a.local_date between previous_start and previous_end
),
by_category as (
  select c.id, c.name, sum(m.minutes) as minutes, count(*) as times,
         count(*) filter (where m.minutes is null) as without_minutes
  from mine m join public.categories c on c.id = m.category_id
  group by c.id, c.name
),
category_change as (
  select c.name, coalesce(n.minutes, 0) as minutes, coalesce(p.minutes, 0) as previous_minutes,
         coalesce(n.minutes, 0) - coalesce(p.minutes, 0) as change
  from (select category_id, sum(minutes) as minutes from mine group by 1) n
  full join (select category_id, sum(minutes) as minutes from before group by 1) p using (category_id)
  join public.categories c on c.id = category_id
),
by_goal as (
  select m.goal_id, sum(m.minutes) as minutes, count(*) as times,
         count(*) filter (where m.minutes is null) as without_minutes
  from mine m where m.goal_id is not null
  group by m.goal_id
),
goal_story as (
  select g.id, g.name, g.starting_point, g.target,
         coalesce(b.minutes, 0) as minutes, coalesce(b.times, 0) as times,
         coalesce(b.without_minutes, 0) as without_minutes,
         (select h.new_value from public.goal_changes h
          where h.goal_id = g.id and h.field = 'status' and h.changed_on < start_date
          order by h.changed_on desc, h.id desc limit 1) as status_then,
         (select h.new_value from public.goal_changes h
          where h.goal_id = g.id and h.field = 'status' and h.changed_on <= end_date
          order by h.changed_on desc, h.id desc limit 1) as status_now
  from public.goals g left join by_goal b on b.goal_id = g.id
  where g.user_id = (select auth.uid())
),
months as (
  select s::date as month from generate_series(date_trunc('month', start_date::timestamp), end_date::timestamp, interval '1 month') s
),
top_category as (
  select id, name from by_category where minutes > 0 order by minutes desc, times desc, name limit 1
),
by_month as (
  select mo.month,
         coalesce(sum(m.minutes), 0) as minutes,
         count(m.id) as times,
         coalesce(sum(m.minutes) filter (where m.category_id = (select id from top_category)), 0) as top_category_minutes
  from months mo left join mine m on date_trunc('month', m.local_date)::date = mo.month
  group by mo.month
),
same_text as (
  select (array_agg(btrim(m.text) order by m.local_date desc, m.created_at desc, m.id))[1] as text, count(*) as times
  from mine m group by lower(btrim(m.text))
)
select jsonb_build_object(
  'activities', (select count(*) from mine),
  'days', (select count(distinct local_date) from mine),
  'minutes', (select coalesce(sum(minutes), 0) from mine),
  'without_minutes', (select count(*) from mine where minutes is null),
  'categories', (select coalesce(jsonb_agg(jsonb_build_object(
      'name', name, 'minutes', coalesce(minutes, 0), 'times', times, 'without_minutes', without_minutes)
      order by coalesce(minutes, 0) desc, times desc, name), '[]'::jsonb) from by_category),
  -- Goals with activities in the period, plus any still in play or changed during it.
  'goals', (select coalesce(jsonb_agg(to_jsonb(s) order by s.minutes desc, s.times desc, s.name), '[]'::jsonb)
            from goal_story s
            where s.times > 0 or s.status_now in ('active', 'paused') or s.status_now is distinct from s.status_then),
  'previous', (select case when count(*) = 0 then null else jsonb_build_object(
      'activities', count(*),
      'minutes', coalesce(sum(minutes), 0),
      'change', (select coalesce(sum(minutes), 0) from mine) - coalesce(sum(minutes), 0),
      'categories', (select coalesce(jsonb_agg(to_jsonb(c) order by abs(c.change) desc, c.name), '[]'::jsonb)
                     from category_change c where c.change <> 0)) end from before),
  'longest', (select jsonb_build_object('text', btrim(text), 'minutes', minutes, 'local_date', local_date)
              from mine where minutes is not null order by minutes desc, local_date, created_at, id limit 1),
  'most_frequent', (select jsonb_build_object('text', text, 'times', times)
                    from same_text where times > 1 order by times desc, text limit 1),
  'top_category', (select name from top_category),
  'months', (select jsonb_agg(to_jsonb(b) order by b.month) from by_month b),
  'fullest_month', (select jsonb_build_object('month', month, 'minutes', minutes)
                    from by_month where minutes > 0 order by minutes desc, month limit 1)
)
$$;

revoke execute on function public.wrapped_months(), public.wrapped(date, date, date, date) from public, anon, authenticated;
grant execute on function public.wrapped_months(), public.wrapped(date, date, date, date) to authenticated;

-- The admin key may backdate goal history. Used only for tests and the sample account.
grant select, update on public.goal_changes to service_role;
