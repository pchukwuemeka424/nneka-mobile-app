-- Cycle calendar: period logs + settings for educational fertile/safe-day estimates
-- Independent of pregnancy so anyone can use it.

create table if not exists public.cycle_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  average_cycle_length int not null default 28
    check (average_cycle_length between 21 and 45),
  average_period_length int not null default 5
    check (average_period_length between 2 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.period_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  start_date date not null,
  end_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint period_logs_end_after_start
    check (end_date is null or end_date >= start_date),
  unique (user_id, start_date)
);

create index if not exists period_logs_user_start_idx
  on public.period_logs (user_id, start_date desc);

create trigger cycle_settings_updated_at
  before update on public.cycle_settings
  for each row execute function public.set_updated_at();

create trigger period_logs_updated_at
  before update on public.period_logs
  for each row execute function public.set_updated_at();

alter table public.cycle_settings enable row level security;
alter table public.period_logs enable row level security;

create policy "Mothers manage own cycle settings"
  on public.cycle_settings for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Mothers manage own period logs"
  on public.period_logs for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.cycle_settings to authenticated;
grant select, insert, update, delete on public.period_logs to authenticated;
