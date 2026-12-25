-- Baby Care Journey: progress, immunisations, clinic visits (birth → ~24 months)

create type public.baby_care_item_status as enum ('upcoming', 'done', 'skipped');

alter table public.notification_preferences
  add column if not exists baby_care_reminders boolean not null default true;

create table if not exists public.baby_care_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  birth_date date not null,
  current_week int not null default 1 check (current_week between 1 and 8),
  current_month int not null default 1 check (current_month between 1 and 24),
  completed_guidance_keys text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pregnancy_id)
);

create index if not exists baby_care_progress_user_idx
  on public.baby_care_progress (user_id);

create table if not exists public.baby_immunizations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  code text not null,
  label text not null,
  due_date date not null,
  status public.baby_care_item_status not null default 'upcoming',
  notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pregnancy_id, code)
);

create index if not exists baby_immunizations_user_due_idx
  on public.baby_immunizations (user_id, due_date);

create table if not exists public.baby_clinic_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  code text not null,
  label text not null,
  due_date date not null,
  purpose text,
  status public.baby_care_item_status not null default 'upcoming',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pregnancy_id, code)
);

create index if not exists baby_clinic_visits_user_due_idx
  on public.baby_clinic_visits (user_id, due_date);

create trigger baby_care_progress_updated_at
  before update on public.baby_care_progress
  for each row execute function public.set_updated_at();

create trigger baby_immunizations_updated_at
  before update on public.baby_immunizations
  for each row execute function public.set_updated_at();

create trigger baby_clinic_visits_updated_at
  before update on public.baby_clinic_visits
  for each row execute function public.set_updated_at();

alter table public.baby_care_progress enable row level security;
alter table public.baby_immunizations enable row level security;
alter table public.baby_clinic_visits enable row level security;

create policy "Mothers manage own baby care progress"
  on public.baby_care_progress for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Mothers manage own baby immunizations"
  on public.baby_immunizations for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Mothers manage own baby clinic visits"
  on public.baby_clinic_visits for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.baby_care_progress to authenticated;
grant select, insert, update, delete on public.baby_immunizations to authenticated;
grant select, insert, update, delete on public.baby_clinic_visits to authenticated;
