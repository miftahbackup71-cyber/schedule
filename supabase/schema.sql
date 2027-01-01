create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  start_time time not null,
  description text not null default '',
  helper_text text not null default '',
  options jsonb not null default '[]'::jsonb,
  position integer not null default 0,
  is_completed boolean not null default false,
  schedule_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_schedules_date_pos
  on public.schedules (schedule_date, position asc);

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_schedules_updated_at on public.schedules;
create trigger trg_schedules_updated_at
  before update on public.schedules
  for each row
  execute function public.set_updated_at();

alter table public.schedules enable row level security;

drop policy if exists "Users can manage their own schedules" on public.schedules;
drop policy if exists "Shared access for all schedules" on public.schedules;
create policy "Shared access for all schedules"
  on public.schedules
  for all
  to anon, authenticated
  using (true)
  with check (true);

create table if not exists public.schedule_meta (
  schedule_date date primary key,
  headline text not null default '' check (char_length(headline) <= 120),
  slug text not null unique check (char_length(slug) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_schedule_meta_slug
  on public.schedule_meta (slug);

drop trigger if exists trg_schedule_meta_updated_at on public.schedule_meta;
create trigger trg_schedule_meta_updated_at
  before update on public.schedule_meta
  for each row
  execute function public.set_updated_at();

alter table public.schedule_meta enable row level security;

drop policy if exists "Shared access for all schedule meta" on public.schedule_meta;
create policy "Shared access for all schedule meta"
  on public.schedule_meta
  for all
  to anon, authenticated
  using (true)
  with check (true);

alter table public.schedules
  add column if not exists options jsonb not null default '[]'::jsonb;
