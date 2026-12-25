-- Baby Care v2: birth details, growth / feeding / illness logs, development milestones (birth → 5 years)

alter table public.pregnancies
  add column if not exists birth_length_cm numeric(4,1)
    check (birth_length_cm is null or birth_length_cm between 20 and 80),
  add column if not exists baby_sex text
    check (baby_sex is null or baby_sex in ('boy', 'girl', 'unspecified'));

alter table public.baby_care_progress
  add column if not exists achieved_milestone_keys text[] not null default '{}';

-- Rows must belong to the caller AND point at one of the caller's own pregnancies.
create or replace function private.owns_pregnancy(p_pregnancy_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.pregnancies p
    where p.id = p_pregnancy_id and p.user_id = (select auth.uid())
  );
$$;

revoke all on function private.owns_pregnancy(uuid) from public, anon;
grant execute on function private.owns_pregnancy(uuid) to authenticated;

create table if not exists public.baby_growth_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(4,2) check (weight_kg is null or weight_kg between 0.3 and 40),
  length_cm numeric(4,1) check (length_cm is null or length_cm between 20 and 130),
  head_cm numeric(4,1) check (head_cm is null or head_cm between 20 and 60),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (weight_kg is not null or length_cm is not null or head_cm is not null)
);

create index if not exists baby_growth_logs_pregnancy_idx
  on public.baby_growth_logs (pregnancy_id, measured_on desc);
create index if not exists baby_growth_logs_user_idx
  on public.baby_growth_logs (user_id);

create table if not exists public.baby_feed_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  fed_at timestamptz not null default now(),
  kind text not null check (kind in ('breast', 'expressed', 'formula', 'solids')),
  side text check (side is null or side in ('left', 'right', 'both')),
  duration_min int check (duration_min is null or duration_min between 1 and 180),
  amount_ml int check (amount_ml is null or amount_ml between 1 and 500),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists baby_feed_logs_pregnancy_idx
  on public.baby_feed_logs (pregnancy_id, fed_at desc);
create index if not exists baby_feed_logs_user_idx
  on public.baby_feed_logs (user_id);

create table if not exists public.baby_illness_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  logged_at timestamptz not null default now(),
  temperature_c numeric(3,1) check (temperature_c is null or temperature_c between 30 and 45),
  symptoms text[] not null default '{}',
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists baby_illness_logs_pregnancy_idx
  on public.baby_illness_logs (pregnancy_id, logged_at desc);
create index if not exists baby_illness_logs_user_idx
  on public.baby_illness_logs (user_id);

create trigger baby_growth_logs_updated_at
  before update on public.baby_growth_logs
  for each row execute function public.set_updated_at();

alter table public.baby_growth_logs enable row level security;
alter table public.baby_feed_logs enable row level security;
alter table public.baby_illness_logs enable row level security;

create policy "Mothers manage own baby growth logs"
  on public.baby_growth_logs for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and private.owns_pregnancy(pregnancy_id));

create policy "Mothers manage own baby feed logs"
  on public.baby_feed_logs for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and private.owns_pregnancy(pregnancy_id));

create policy "Mothers manage own baby illness logs"
  on public.baby_illness_logs for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and private.owns_pregnancy(pregnancy_id));

grant select, insert, update, delete on public.baby_growth_logs to authenticated;
grant select, insert, update, delete on public.baby_feed_logs to authenticated;
grant select, insert, update, delete on public.baby_illness_logs to authenticated;
