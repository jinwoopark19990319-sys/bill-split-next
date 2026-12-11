-- Bill Splitter: saved splits.
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

create table if not exists public.splits (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now(),
  title           text,
  mode            text not null check (mode in ('even', 'items')),
  subtotal_cents  integer not null check (subtotal_cents >= 0),
  tax_cents       integer not null default 0 check (tax_cents >= 0),
  tip_percent     numeric(5,2) not null default 0,
  tip_cents       integer not null default 0 check (tip_cents >= 0),
  total_cents     integer not null check (total_cents >= 0),
  people          jsonb not null,   -- [{ "name": "Alex", "owed_cents": 4209 }, ...]
  items           jsonb not null default '[]'::jsonb  -- [{ "name", "price_cents", "shared_by": [names] }]
);

create index if not exists splits_user_created_idx on public.splits (user_id, created_at desc);

-- Let logged-in users reach the table through the API (RLS below still limits rows).
grant select, insert, delete on public.splits to authenticated;

-- Row level security: each user can only see and change their own splits.
alter table public.splits enable row level security;

drop policy if exists "Users read own splits" on public.splits;
create policy "Users read own splits" on public.splits
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users insert own splits" on public.splits;
create policy "Users insert own splits" on public.splits
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users delete own splits" on public.splits;
create policy "Users delete own splits" on public.splits
  for delete to authenticated using (auth.uid() = user_id);
