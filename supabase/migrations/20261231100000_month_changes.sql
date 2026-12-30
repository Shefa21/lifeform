-- One change, chosen at the end of a month's Wrapped, for the month after it. Nothing existing is removed or rewritten.
-- What really happened is never stored: the next Wrapped works it out from what was logged.
create table public.month_changes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The month it is for, as its first day
  month date not null check (extract(day from month) = 1),
  category_id uuid not null,
  direction text not null check (direction in ('more', 'less')),
  created_at timestamptz not null default now(),
  primary key (user_id, month),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);
create index month_changes_category on public.month_changes (category_id, user_id);

alter table public.month_changes enable row level security;
create policy "own month changes" on public.month_changes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.month_changes from anon, authenticated;
grant select, insert, update, delete on public.month_changes to authenticated;

-- The export also carries the chosen changes.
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
                     from public.world_pieces p where p.user_id = (select auth.uid())),
    'month_changes', (select coalesce(jsonb_agg(to_jsonb(m) order by m.month), '[]'::jsonb)
                      from public.month_changes m where m.user_id = (select auth.uid()))
  )
$$;
