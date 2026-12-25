-- Differentiation features: birth/Omugwo, birth prep, facilities, messaging prefs, caregivers
-- Educational content remains clinically_reviewed = false until signed off.

create type public.pregnancy_status as enum ('active', 'delivered', 'archived');
create type public.caregiver_invite_status as enum ('pending', 'active', 'revoked', 'expired');
create type public.message_channel as enum ('sms', 'whatsapp');
create type public.message_delivery_status as enum ('pending', 'sent', 'failed');

alter table public.pregnancies
  add column if not exists status public.pregnancy_status not null default 'active',
  add column if not exists birth_date date,
  add column if not exists birth_weight_kg numeric(5,2),
  add column if not exists birth_hospital_id uuid references public.hospitals (id),
  add column if not exists birth_notes text;

update public.pregnancies
set status = case when is_active then 'active'::public.pregnancy_status else 'archived'::public.pregnancy_status end
where status = 'active' and is_active = false;

alter table public.hospitals
  add column if not exists capabilities text[] not null default '{}',
  add column if not exists hours text,
  add column if not exists accepts_emergency boolean not null default true,
  add column if not exists address text;

alter table public.notification_preferences
  add column if not exists sms_bridge boolean not null default false,
  add column if not exists whatsapp_bridge boolean not null default false,
  add column if not exists preferred_language text not null default 'en',
  add column if not exists omugwo_reminders boolean not null default true;

create table if not exists public.birth_preparedness_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  preferred_hospital_id uuid references public.hospitals (id),
  backup_hospital_id uuid references public.hospitals (id),
  escort_name text,
  escort_phone text,
  transport_notes text,
  day_plan text,
  night_plan text,
  bag_checklist jsonb not null default '[]'::jsonb,
  docs_checklist jsonb not null default '[]'::jsonb,
  money_ready boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pregnancy_id)
);

create index if not exists birth_preparedness_plans_user_idx
  on public.birth_preparedness_plans (user_id);

create table if not exists public.omugwo_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  start_date date not null,
  current_day int not null default 1 check (current_day between 1 and 56),
  completed_days int[] not null default '{}',
  caregiver_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pregnancy_id)
);

create index if not exists omugwo_progress_user_idx
  on public.omugwo_progress (user_id);

create table if not exists public.caregiver_invites (
  id uuid primary key default gen_random_uuid(),
  mother_user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  invite_code text not null unique,
  caregiver_name text not null,
  caregiver_phone text,
  relationship text,
  status public.caregiver_invite_status not null default 'pending',
  expires_at timestamptz not null default (now() + interval '40 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists caregiver_invites_mother_idx
  on public.caregiver_invites (mother_user_id);

create table if not exists public.postpartum_mood_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  omugwo_day int check (omugwo_day between 1 and 56),
  mood int not null check (mood between 1 and 5),
  anxiety int check (anxiety between 1 and 5),
  sleep_ok boolean,
  bonding_ok boolean,
  notes text,
  needs_support boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists postpartum_mood_logs_user_idx
  on public.postpartum_mood_logs (user_id, created_at desc);

create table if not exists public.message_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel public.message_channel not null,
  purpose text not null,
  target_phone text not null,
  body text not null,
  status public.message_delivery_status not null default 'pending',
  delivery_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists message_outbox_user_idx
  on public.message_outbox (user_id, created_at desc);

create trigger birth_preparedness_plans_updated_at
  before update on public.birth_preparedness_plans
  for each row execute function public.set_updated_at();

create trigger omugwo_progress_updated_at
  before update on public.omugwo_progress
  for each row execute function public.set_updated_at();

create trigger caregiver_invites_updated_at
  before update on public.caregiver_invites
  for each row execute function public.set_updated_at();

create trigger message_outbox_updated_at
  before update on public.message_outbox
  for each row execute function public.set_updated_at();

-- Seed maternity capabilities for demo hospitals
update public.hospitals
set
  capabilities = array['delivery', 'c_section', 'blood_bank', 'antenatal', 'postnatal'],
  hours = '24/7 maternity',
  accepts_emergency = true,
  address = coalesce(address, city)
where connection_code in ('NNEKA-DEMO', 'ABJ-MATERNAL');

insert into public.hospitals (name, city, state, phone, connection_code, capabilities, hours, accepts_emergency, address)
values
  (
    'Lagos Island Maternity Hospital',
    'Lagos',
    'Lagos',
    '+2348011110001',
    'LAG-MATERNITY',
    array['delivery', 'c_section', 'blood_bank', 'antenatal', 'postnatal', 'nicu'],
    '24/7',
    true,
    'Lagos Island'
  ),
  (
    'National Hospital Abuja — Maternity',
    'Abuja',
    'FCT',
    '+2348011110002',
    'ABJ-NATIONAL',
    array['delivery', 'c_section', 'blood_bank', 'antenatal', 'postnatal', 'nicu'],
    '24/7',
    true,
    'Central Business District, Abuja'
  ),
  (
    'Enugu State University Teaching Hospital',
    'Enugu',
    'Enugu',
    '+2348011110003',
    'ENU-ESUTH',
    array['delivery', 'c_section', 'antenatal', 'postnatal'],
    '24/7 emergency',
    true,
    'Park Lane, Enugu'
  )
on conflict (connection_code) do update
set
  capabilities = excluded.capabilities,
  hours = excluded.hours,
  accepts_emergency = excluded.accepts_emergency,
  address = excluded.address,
  phone = excluded.phone;

-- RLS
alter table public.birth_preparedness_plans enable row level security;
alter table public.omugwo_progress enable row level security;
alter table public.caregiver_invites enable row level security;
alter table public.postpartum_mood_logs enable row level security;
alter table public.message_outbox enable row level security;

create policy "Mothers manage own birth prep"
  on public.birth_preparedness_plans for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Mothers manage own omugwo progress"
  on public.omugwo_progress for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Mothers manage own caregiver invites"
  on public.caregiver_invites for all
  to authenticated
  using ((select auth.uid()) = mother_user_id)
  with check ((select auth.uid()) = mother_user_id);

create policy "Authenticated read caregiver invite by code"
  on public.caregiver_invites for select
  to authenticated
  using (status in ('pending', 'active'));

create policy "Mothers manage own mood logs"
  on public.postpartum_mood_logs for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Mothers read own message outbox"
  on public.message_outbox for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Mothers insert own message outbox"
  on public.message_outbox for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.birth_preparedness_plans to authenticated;
grant select, insert, update, delete on public.omugwo_progress to authenticated;
grant select, insert, update, delete on public.caregiver_invites to authenticated;
grant select, insert, update, delete on public.postpartum_mood_logs to authenticated;
grant select, insert on public.message_outbox to authenticated;
