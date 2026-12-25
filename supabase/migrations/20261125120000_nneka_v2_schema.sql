-- Nneka v2 schema — clean rebuild
-- Apply to a NEW Supabase project. Do not drop production data without backup + authorization.

create extension if not exists "pgcrypto";

create type public.user_role as enum ('mother', 'provider', 'admin');
create type public.dating_method as enum ('lmp', 'edd', 'ultrasound');
create type public.appointment_status as enum ('scheduled', 'completed', 'cancelled', 'missed');
create type public.connection_status as enum ('pending', 'active', 'revoked', 'declined');
create type public.sos_status as enum ('pending', 'sent', 'failed', 'acknowledged');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'mother',
  full_name text,
  phone text,
  date_of_birth date,
  avatar_url text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pregnancies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  dating_method public.dating_method not null,
  last_menstrual_period date,
  estimated_due_date date not null,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index pregnancies_one_active_per_user
  on public.pregnancies (user_id)
  where is_active = true;

create table public.pregnancy_week_content (
  week_number int primary key check (week_number between 1 and 42),
  baby_development text not null,
  mother_changes text not null,
  what_to_expect text not null,
  guidance text not null,
  nutrition text not null,
  antenatal_care text not null,
  warning_signs text not null,
  preparation text not null,
  clinically_reviewed boolean not null default false,
  references_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text,
  state text,
  phone text,
  connection_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  full_name text not null,
  specialty text,
  hospital_id uuid references public.hospitals (id),
  license_number text,
  connection_code text not null unique,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  scheduled_at timestamptz not null,
  location text,
  hospital_id uuid references public.hospitals (id),
  provider_id uuid references public.providers (id),
  notes text,
  status public.appointment_status not null default 'scheduled',
  reminder_hours_before int[] not null default array[24, 3],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index appointments_user_scheduled_idx
  on public.appointments (user_id, scheduled_at);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  logged_at timestamptz not null default now(),
  mood int check (mood between 1 and 5),
  energy int check (energy between 1 and 5),
  pain int check (pain between 0 and 10),
  wellbeing_note text,
  symptoms text[] not null default '{}',
  systolic_bp int,
  diastolic_bp int,
  share_with_provider boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index check_ins_user_logged_idx
  on public.check_ins (user_id, logged_at desc);

create table public.care_connections (
  id uuid primary key default gen_random_uuid(),
  mother_user_id uuid not null references public.profiles (id) on delete cascade,
  provider_id uuid references public.providers (id) on delete set null,
  hospital_id uuid references public.hospitals (id) on delete set null,
  status public.connection_status not null default 'pending',
  share_check_ins boolean not null default true,
  share_appointments boolean not null default true,
  share_pregnancy boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (provider_id is not null or hospital_id is not null)
);

create table public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  phone text not null,
  relationship text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.emergency_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  blood_group text,
  allergies text,
  notes text,
  hospital_id uuid references public.hospitals (id),
  provider_id uuid references public.providers (id),
  updated_at timestamptz not null default now()
);

create table public.sos_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid references public.pregnancies (id) on delete set null,
  latitude double precision,
  longitude double precision,
  status public.sos_status not null default 'pending',
  delivery_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  weekly_updates boolean not null default true,
  appointment_reminders boolean not null default true,
  milestone_reminders boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger pregnancies_updated_at
  before update on public.pregnancies
  for each row execute function public.set_updated_at();

create trigger appointments_updated_at
  before update on public.appointments
  for each row execute function public.set_updated_at();

create trigger check_ins_updated_at
  before update on public.check_ins
  for each row execute function public.set_updated_at();

create trigger care_connections_updated_at
  before update on public.care_connections
  for each row execute function public.set_updated_at();

-- Auto-create mother profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'mother')
  );
  insert into public.notification_preferences (user_id) values (new.id);
  insert into public.emergency_profiles (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
