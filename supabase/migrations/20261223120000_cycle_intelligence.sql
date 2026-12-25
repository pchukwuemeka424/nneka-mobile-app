-- Nneka Cycle Intelligence — core data model.
-- Additive: keeps cycle_settings and period_logs; extends notification_preferences.
-- Sensitive payloads (sexual activity, delayed-period questionnaire) are encrypted
-- with pgcrypto using a key generated inside Supabase Vault (never in the repo).

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.cycle_regularity as enum ('regular', 'irregular', 'unsure');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.pregnancy_intention as enum ('trying', 'avoiding', 'unsure', 'prefer_not_to_say');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.cycle_region as enum ('NG', 'UK', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.flow_intensity as enum ('none', 'spotting', 'light', 'moderate', 'heavy');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.symptom_category as enum ('physical', 'emotional', 'sleep', 'digestive', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.prediction_confidence as enum ('low', 'medium', 'high');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.cycle_phase as enum ('menstrual', 'follicular', 'ovulatory', 'luteal');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.cycle_notification_mode as enum ('daily_tips', 'phase_based', 'important_only');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Encryption key (generated server-side, stored in Vault)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'cycle_sensitive_key') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'base64'),
      'cycle_sensitive_key',
      'Symmetric key for Nneka Cycle Intelligence sensitive payloads'
    );
  end if;
end $$;

create or replace function public.cycle_encrypt(p_payload jsonb)
returns bytea
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'cycle_sensitive_key';
  if v_key is null then
    raise exception 'cycle_sensitive_key is not configured';
  end if;
  return extensions.pgp_sym_encrypt(p_payload::text, v_key, 'cipher-algo=aes256');
end;
$$;

create or replace function public.cycle_decrypt(p_payload bytea)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  if p_payload is null then
    return null;
  end if;
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'cycle_sensitive_key';
  if v_key is null then
    raise exception 'cycle_sensitive_key is not configured';
  end if;
  return extensions.pgp_sym_decrypt(p_payload, v_key)::jsonb;
end;
$$;

revoke all on function public.cycle_encrypt(jsonb) from public, anon, authenticated;
revoke all on function public.cycle_decrypt(bytea) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Audit log (metadata only — never sensitive values)
-- ---------------------------------------------------------------------------
create table if not exists public.cycle_audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null check (action ~ '^[a-z_]{2,48}$'),
  table_name text not null check (table_name ~ '^[a-z_]{2,48}$'),
  record_id text,
  created_at timestamptz not null default now()
);

create index if not exists cycle_audit_log_user_created_idx
  on public.cycle_audit_log (user_id, created_at desc);

alter table public.cycle_audit_log enable row level security;

create policy "Users read own cycle audit log"
  on public.cycle_audit_log for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.cycle_audit_log from anon, authenticated;
grant select on public.cycle_audit_log to authenticated;

create or replace function public.log_cycle_audit(
  p_user_id uuid,
  p_action text,
  p_table text,
  p_record_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null
     or not exists (select 1 from public.profiles where id = p_user_id) then
    return;
  end if;
  insert into public.cycle_audit_log (user_id, action, table_name, record_id)
  values (p_user_id, p_action, p_table, p_record_id);
end;
$$;

revoke all on function public.log_cycle_audit(uuid, text, text, text) from public, anon, authenticated;

create or replace function public.cycle_audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
  else
    v_row := to_jsonb(new);
  end if;
  perform public.log_cycle_audit(
    (v_row->>'user_id')::uuid,
    lower(tg_op),
    tg_table_name,
    v_row->>'id'
  );
  return null;
end;
$$;

revoke all on function public.cycle_audit_trigger() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Menstrual profile (baseline cycle profile)
-- ---------------------------------------------------------------------------
create table if not exists public.menstrual_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  baseline_cycle_length int not null default 28
    check (baseline_cycle_length between 15 and 90),
  baseline_period_length int not null default 5
    check (baseline_period_length between 1 and 14),
  baseline_source text not null default 'user'
    check (baseline_source in ('user', 'history', 'default')),
  regularity public.cycle_regularity not null default 'unsure',
  last_menstrual_period date,
  typical_symptoms text[] not null default '{}'
    check (cardinality(typical_symptoms) <= 40),
  health_history jsonb not null default '{}'::jsonb
    check (jsonb_typeof(health_history) = 'object'),
  pregnancy_intention public.pregnancy_intention,
  region public.cycle_region not null default 'NG',
  timezone text not null default 'Africa/Lagos'
    check (length(timezone) between 1 and 64),
  ai_context_consent boolean not null default false,
  sexual_log_enabled boolean not null default false,
  baseline_history jsonb not null default '[]'::jsonb
    check (jsonb_typeof(baseline_history) = 'array'),
  setup_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.menstrual_profiles_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Rejects unknown IANA zones (raises invalid_parameter_value).
  perform now() at time zone new.timezone;
  if new.last_menstrual_period is not null
     and new.last_menstrual_period > (now() at time zone new.timezone)::date then
    raise exception 'last_menstrual_period cannot be in the future';
  end if;
  -- Baseline history is append-only.
  if tg_op = 'UPDATE'
     and jsonb_array_length(new.baseline_history) < jsonb_array_length(old.baseline_history) then
    raise exception 'baseline_history is append-only';
  end if;
  return new;
end;
$$;

revoke all on function public.menstrual_profiles_validate() from public, anon, authenticated;

create trigger menstrual_profiles_validate
  before insert or update on public.menstrual_profiles
  for each row execute function public.menstrual_profiles_validate();

create trigger menstrual_profiles_updated_at
  before update on public.menstrual_profiles
  for each row execute function public.set_updated_at();

create trigger menstrual_profiles_audit
  after insert or update or delete on public.menstrual_profiles
  for each row execute function public.cycle_audit_trigger();

alter table public.menstrual_profiles enable row level security;

create policy "Users manage own menstrual profile"
  on public.menstrual_profiles for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.menstrual_profiles from anon;
grant select, insert, update, delete on public.menstrual_profiles to authenticated;

-- Backfill from the legacy cycle_settings + period_logs.
insert into public.menstrual_profiles (
  user_id, baseline_cycle_length, baseline_period_length, baseline_source,
  last_menstrual_period, setup_completed_at
)
select
  cs.user_id,
  cs.average_cycle_length,
  least(cs.average_period_length, 14),
  'user',
  (select max(pl.start_date) from public.period_logs pl where pl.user_id = cs.user_id),
  cs.created_at
from public.cycle_settings cs
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Period logs: soft delete + corrections + revision history
-- ---------------------------------------------------------------------------
alter table public.period_logs
  add column if not exists source text not null default 'recorded'
    check (source in ('recorded', 'corrected', 'imported')),
  add column if not exists is_deleted boolean not null default false,
  add column if not exists deleted_at timestamptz;

create index if not exists period_logs_user_active_idx
  on public.period_logs (user_id, start_date desc)
  where is_deleted = false;

create table if not exists public.period_log_revisions (
  id bigint generated always as identity primary key,
  period_log_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  operation text not null check (operation in ('update', 'soft_delete', 'restore', 'delete')),
  old_start_date date,
  old_end_date date,
  new_start_date date,
  new_end_date date,
  changed_at timestamptz not null default now()
);

create index if not exists period_log_revisions_user_idx
  on public.period_log_revisions (user_id, changed_at desc);

alter table public.period_log_revisions enable row level security;

create policy "Users read own period revisions"
  on public.period_log_revisions for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.period_log_revisions from anon, authenticated;
grant select on public.period_log_revisions to authenticated;

create or replace function public.period_logs_revision_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_op text;
begin
  if not exists (select 1 from public.profiles where id = coalesce(new.user_id, old.user_id)) then
    return null; -- account deletion cascade
  end if;

  if tg_op = 'DELETE' then
    v_op := 'delete';
  elsif new.is_deleted and not old.is_deleted then
    v_op := 'soft_delete';
  elsif old.is_deleted and not new.is_deleted then
    v_op := 'restore';
  elsif new.start_date is distinct from old.start_date
     or new.end_date is distinct from old.end_date then
    v_op := 'update';
  else
    return null;
  end if;

  insert into public.period_log_revisions (
    period_log_id, user_id, operation,
    old_start_date, old_end_date, new_start_date, new_end_date
  ) values (
    old.id, old.user_id, v_op,
    old.start_date, old.end_date,
    case when tg_op = 'DELETE' then null else new.start_date end,
    case when tg_op = 'DELETE' then null else new.end_date end
  );
  return null;
end;
$$;

revoke all on function public.period_logs_revision_trigger() from public, anon, authenticated;

drop trigger if exists period_logs_revision on public.period_logs;
create trigger period_logs_revision
  after update or delete on public.period_logs
  for each row execute function public.period_logs_revision_trigger();

drop trigger if exists period_logs_audit on public.period_logs;
create trigger period_logs_audit
  after insert or update or delete on public.period_logs
  for each row execute function public.cycle_audit_trigger();

create or replace function public.period_logs_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.start_date > current_date + 1 then
    raise exception 'Period start cannot be in the future';
  end if;
  if new.end_date is not null and new.end_date - new.start_date > 20 then
    raise exception 'Period length looks too long (over 21 days). Please check the dates.';
  end if;
  if new.notes is not null and length(new.notes) > 2000 then
    raise exception 'Notes are too long';
  end if;
  if tg_op = 'UPDATE' and new.start_date is distinct from old.start_date then
    new.source := 'corrected';
  end if;
  if new.is_deleted and new.deleted_at is null then
    new.deleted_at := now();
  elsif not new.is_deleted then
    new.deleted_at := null;
  end if;
  return new;
end;
$$;

revoke all on function public.period_logs_validate() from public, anon, authenticated;

drop trigger if exists period_logs_validate on public.period_logs;
create trigger period_logs_validate
  before insert or update on public.period_logs
  for each row execute function public.period_logs_validate();

-- ---------------------------------------------------------------------------
-- Derived menstrual cycles
-- ---------------------------------------------------------------------------
create table if not exists public.menstrual_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  period_log_id uuid not null references public.period_logs (id) on delete cascade,
  start_date date not null,
  period_end_date date,
  next_start_date date,
  cycle_length int,
  period_length int,
  is_outlier boolean not null default false,
  computed_at timestamptz not null default now(),
  unique (user_id, start_date)
);

create index if not exists menstrual_cycles_user_start_idx
  on public.menstrual_cycles (user_id, start_date desc);
create index if not exists menstrual_cycles_period_log_idx
  on public.menstrual_cycles (period_log_id);

alter table public.menstrual_cycles enable row level security;

create policy "Users manage own derived cycles"
  on public.menstrual_cycles for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.menstrual_cycles from anon;
grant select, insert, delete on public.menstrual_cycles to authenticated;

create or replace function public.recompute_menstrual_cycles(p_user_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.menstrual_cycles where user_id = p_user_id;

  insert into public.menstrual_cycles (
    user_id, period_log_id, start_date, period_end_date, next_start_date,
    cycle_length, period_length, is_outlier
  )
  select
    s.user_id,
    s.id,
    s.start_date,
    s.end_date,
    s.next_start,
    case when s.next_start is null then null else s.next_start - s.start_date end,
    case when s.end_date is null then null else s.end_date - s.start_date + 1 end,
    coalesce((s.next_start - s.start_date) not between 21 and 45, false)
  from (
    select
      pl.id, pl.user_id, pl.start_date, pl.end_date,
      lead(pl.start_date) over (order by pl.start_date) as next_start
    from public.period_logs pl
    where pl.user_id = p_user_id and pl.is_deleted = false
  ) s;
end;
$$;

revoke all on function public.recompute_menstrual_cycles(uuid) from public, anon;
grant execute on function public.recompute_menstrual_cycles(uuid) to authenticated;

create or replace function public.period_logs_recompute_trigger()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  if not exists (select 1 from public.profiles where id = v_user) then
    return null;
  end if;
  perform public.recompute_menstrual_cycles(v_user);
  return null;
end;
$$;

revoke all on function public.period_logs_recompute_trigger() from public, anon;
grant execute on function public.period_logs_recompute_trigger() to authenticated;

drop trigger if exists period_logs_recompute on public.period_logs;
create trigger period_logs_recompute
  after insert or update or delete on public.period_logs
  for each row execute function public.period_logs_recompute_trigger();

-- Build derived rows for existing users.
do $$
declare r record;
begin
  for r in select distinct user_id from public.period_logs loop
    perform public.recompute_menstrual_cycles(r.user_id);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Daily logs + symptoms
-- ---------------------------------------------------------------------------
create table if not exists public.cycle_day_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  log_date date not null,
  flow public.flow_intensity,
  pain_level smallint check (pain_level between 0 and 10),
  mood smallint check (mood between 1 and 5),
  energy smallint check (energy between 1 and 5),
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists cycle_day_logs_user_date_idx
  on public.cycle_day_logs (user_id, log_date desc);

create trigger cycle_day_logs_updated_at
  before update on public.cycle_day_logs
  for each row execute function public.set_updated_at();

alter table public.cycle_day_logs enable row level security;

create policy "Users manage own cycle day logs"
  on public.cycle_day_logs for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cycle_day_logs from anon;
grant select, insert, update, delete on public.cycle_day_logs to authenticated;

create table if not exists public.cycle_symptoms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  day_log_id uuid not null references public.cycle_day_logs (id) on delete cascade,
  symptom_code text not null check (symptom_code ~ '^[a-z_]{2,40}$'),
  category public.symptom_category not null,
  severity smallint not null default 1 check (severity between 1 and 3),
  created_at timestamptz not null default now(),
  unique (day_log_id, symptom_code)
);

create index if not exists cycle_symptoms_user_idx
  on public.cycle_symptoms (user_id, symptom_code);
create index if not exists cycle_symptoms_day_log_idx
  on public.cycle_symptoms (day_log_id);

alter table public.cycle_symptoms enable row level security;

create policy "Users manage own cycle symptoms"
  on public.cycle_symptoms for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.cycle_day_logs d
      where d.id = day_log_id and d.user_id = (select auth.uid())
    )
  );

revoke all on public.cycle_symptoms from anon;
grant select, insert, update, delete on public.cycle_symptoms to authenticated;

create or replace view public.symptom_history
with (security_invoker = true)
as
select
  s.user_id,
  s.symptom_code,
  s.category,
  s.severity,
  d.log_date,
  c.start_date as cycle_start_date,
  c.next_start_date,
  (d.log_date - c.start_date + 1) as cycle_day,
  case when c.next_start_date is null then null
       else c.next_start_date - d.log_date end as days_before_next_period
from public.cycle_symptoms s
join public.cycle_day_logs d on d.id = s.day_log_id
left join lateral (
  select mc.start_date, mc.next_start_date
  from public.menstrual_cycles mc
  where mc.user_id = s.user_id
    and mc.start_date <= d.log_date
  order by mc.start_date desc
  limit 1
) c on true;

revoke all on public.symptom_history from anon;
grant select on public.symptom_history to authenticated;

-- ---------------------------------------------------------------------------
-- Prediction snapshots (append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.cycle_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  algorithm_version text not null,
  based_on_cycle_start date,
  baseline_length numeric(5, 2) not null,
  adaptive_length numeric(5, 2) not null,
  next_period_start date not null,
  period_length int not null,
  ovulation_date date,
  fertile_start date,
  fertile_end date,
  confidence public.prediction_confidence not null,
  is_irregular boolean not null default false,
  cycles_used int not null default 0,
  created_at timestamptz not null default now(),
  superseded_at timestamptz
);

create unique index if not exists cycle_predictions_one_current
  on public.cycle_predictions (user_id)
  where superseded_at is null;
create index if not exists cycle_predictions_user_created_idx
  on public.cycle_predictions (user_id, created_at desc);

alter table public.cycle_predictions enable row level security;

create policy "Users read own predictions"
  on public.cycle_predictions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert own predictions"
  on public.cycle_predictions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users supersede own predictions"
  on public.cycle_predictions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cycle_predictions from anon, authenticated;
grant select, insert on public.cycle_predictions to authenticated;
grant update (superseded_at) on public.cycle_predictions to authenticated;

create or replace function public.record_cycle_prediction(p jsonb)
returns public.cycle_predictions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_row public.cycle_predictions;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  update public.cycle_predictions
     set superseded_at = now()
   where user_id = v_user and superseded_at is null;

  insert into public.cycle_predictions (
    user_id, algorithm_version, based_on_cycle_start, baseline_length, adaptive_length,
    next_period_start, period_length, ovulation_date, fertile_start, fertile_end,
    confidence, is_irregular, cycles_used
  ) values (
    v_user,
    p->>'algorithm_version',
    (p->>'based_on_cycle_start')::date,
    (p->>'baseline_length')::numeric,
    (p->>'adaptive_length')::numeric,
    (p->>'next_period_start')::date,
    (p->>'period_length')::int,
    (p->>'ovulation_date')::date,
    (p->>'fertile_start')::date,
    (p->>'fertile_end')::date,
    (p->>'confidence')::public.prediction_confidence,
    coalesce((p->>'is_irregular')::boolean, false),
    coalesce((p->>'cycles_used')::int, 0)
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.record_cycle_prediction(jsonb) from public, anon;
grant execute on function public.record_cycle_prediction(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Delayed-period assessments (answers encrypted)
-- ---------------------------------------------------------------------------
create table if not exists public.cycle_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  assessment_type text not null default 'delayed_period'
    check (assessment_type in ('delayed_period')),
  days_late int,
  answers_encrypted bytea not null,
  guidance_codes text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists cycle_assessments_user_idx
  on public.cycle_assessments (user_id, created_at desc);

alter table public.cycle_assessments enable row level security;
revoke all on public.cycle_assessments from anon, authenticated;

create or replace function public.save_cycle_assessment(
  p_answers jsonb,
  p_guidance_codes text[],
  p_days_late int
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 4000 then
    raise exception 'Invalid answers';
  end if;
  insert into public.cycle_assessments (user_id, days_late, answers_encrypted, guidance_codes)
  values (v_user, p_days_late, public.cycle_encrypt(p_answers), coalesce(p_guidance_codes, '{}'))
  returning id into v_id;
  perform public.log_cycle_audit(v_user, 'insert', 'cycle_assessments', v_id::text);
  return v_id;
end;
$$;

create or replace function public.list_cycle_assessments()
returns table (
  id uuid,
  days_late int,
  answers jsonb,
  guidance_codes text[],
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  return query
    select a.id, a.days_late, public.cycle_decrypt(a.answers_encrypted), a.guidance_codes, a.created_at
    from public.cycle_assessments a
    where a.user_id = auth.uid()
    order by a.created_at desc
    limit 50;
end;
$$;

revoke all on function public.save_cycle_assessment(jsonb, text[], int) from public, anon;
revoke all on function public.list_cycle_assessments() from public, anon;
grant execute on function public.save_cycle_assessment(jsonb, text[], int) to authenticated;
grant execute on function public.list_cycle_assessments() to authenticated;

-- ---------------------------------------------------------------------------
-- Sexual activity log (encrypted, RPC-only)
-- ---------------------------------------------------------------------------
create table if not exists public.sexual_activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  activity_date date not null,
  payload bytea not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sexual_activity_logs_user_date_idx
  on public.sexual_activity_logs (user_id, activity_date desc);

create trigger sexual_activity_logs_updated_at
  before update on public.sexual_activity_logs
  for each row execute function public.set_updated_at();

alter table public.sexual_activity_logs enable row level security;
revoke all on public.sexual_activity_logs from anon, authenticated;

create or replace function public.validate_sexual_activity_details(p jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  k text;
  allowed text[] := array[
    'protection', 'condom_used', 'contraception_method',
    'emergency_contraception', 'pregnancy_intention', 'notes'
  ];
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Details must be an object';
  end if;
  for k in select jsonb_object_keys(p) loop
    if not (k = any(allowed)) then
      raise exception 'Unknown field: %', k;
    end if;
  end loop;
  if p ? 'protection' and (p->>'protection') not in ('protected', 'unprotected', 'unsure') then
    raise exception 'Invalid protection value';
  end if;
  if p ? 'notes' and length(p->>'notes') > 1000 then
    raise exception 'Notes are too long';
  end if;
  return p;
end;
$$;

revoke all on function public.validate_sexual_activity_details(jsonb) from public, anon, authenticated;

create or replace function public.log_sexual_activity(p_activity_date date, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if p_activity_date is null or p_activity_date > current_date + 1 then
    raise exception 'Invalid date';
  end if;
  insert into public.sexual_activity_logs (user_id, activity_date, payload)
  values (v_user, p_activity_date,
          public.cycle_encrypt(public.validate_sexual_activity_details(p_details)))
  returning id into v_id;
  perform public.log_cycle_audit(v_user, 'insert', 'sexual_activity_logs', v_id::text);
  return v_id;
end;
$$;

create or replace function public.update_sexual_activity(
  p_id uuid,
  p_activity_date date,
  p_details jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if p_activity_date is null or p_activity_date > current_date + 1 then
    raise exception 'Invalid date';
  end if;
  update public.sexual_activity_logs
     set activity_date = p_activity_date,
         payload = public.cycle_encrypt(public.validate_sexual_activity_details(p_details))
   where id = p_id and user_id = v_user;
  if not found then
    raise exception 'Entry not found';
  end if;
  perform public.log_cycle_audit(v_user, 'update', 'sexual_activity_logs', p_id::text);
end;
$$;

create or replace function public.list_sexual_activity(p_limit int default 100)
returns table (
  id uuid,
  activity_date date,
  details jsonb,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  return query
    select s.id, s.activity_date, public.cycle_decrypt(s.payload), s.created_at, s.updated_at
    from public.sexual_activity_logs s
    where s.user_id = auth.uid()
    order by s.activity_date desc, s.created_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

create or replace function public.delete_sexual_activity(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  delete from public.sexual_activity_logs where id = p_id and user_id = v_user;
  if found then
    perform public.log_cycle_audit(v_user, 'delete', 'sexual_activity_logs', p_id::text);
  end if;
end;
$$;

create or replace function public.delete_all_sexual_activity()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_count int;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  delete from public.sexual_activity_logs where user_id = v_user;
  get diagnostics v_count = row_count;
  perform public.log_cycle_audit(v_user, 'delete_all', 'sexual_activity_logs', null);
  return v_count;
end;
$$;

revoke all on function public.log_sexual_activity(date, jsonb) from public, anon;
revoke all on function public.update_sexual_activity(uuid, date, jsonb) from public, anon;
revoke all on function public.list_sexual_activity(int) from public, anon;
revoke all on function public.delete_sexual_activity(uuid) from public, anon;
revoke all on function public.delete_all_sexual_activity() from public, anon;
grant execute on function public.log_sexual_activity(date, jsonb) to authenticated;
grant execute on function public.update_sexual_activity(uuid, date, jsonb) to authenticated;
grant execute on function public.list_sexual_activity(int) to authenticated;
grant execute on function public.delete_sexual_activity(uuid) to authenticated;
grant execute on function public.delete_all_sexual_activity() to authenticated;

-- ---------------------------------------------------------------------------
-- Educational content (reviewed content source)
-- ---------------------------------------------------------------------------
create table if not exists public.educational_content (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9-]{2,80}$'),
  locale text not null default 'en' check (locale in ('en', 'ig', 'yo', 'ha', 'pcm')),
  region public.cycle_region,
  phase public.cycle_phase,
  category text not null check (category ~ '^[a-z_]{2,40}$'),
  title text not null,
  summary text not null,
  body text not null,
  warning_signs text,
  sort_order int not null default 0,
  clinically_reviewed boolean not null default false,
  reviewed_by text,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (slug, locale)
);

create index if not exists educational_content_phase_idx
  on public.educational_content (phase, category, locale);

create trigger educational_content_updated_at
  before update on public.educational_content
  for each row execute function public.set_updated_at();

alter table public.educational_content enable row level security;

create policy "Authenticated users read educational content"
  on public.educational_content for select
  to authenticated
  using (true);

revoke all on public.educational_content from anon, authenticated;
grant select on public.educational_content to authenticated;

-- ---------------------------------------------------------------------------
-- Notification preferences (extend existing table)
-- ---------------------------------------------------------------------------
alter table public.notification_preferences
  add column if not exists cycle_mode public.cycle_notification_mode not null default 'phase_based',
  add column if not exists cycle_categories text[] not null default array[
    'period_approaching', 'period_started', 'period_logging', 'hygiene', 'pms_preparation',
    'pms_management', 'follicular', 'ovulation', 'fertility_awareness', 'nutrition',
    'exercise', 'sleep_wellbeing', 'sexual_health', 'pregnancy_awareness',
    'delayed_period', 'health_alerts'
  ],
  add column if not exists quiet_hours_start time,
  add column if not exists quiet_hours_end time,
  add column if not exists paused_until timestamptz,
  add column if not exists timezone text not null default 'Africa/Lagos',
  add column if not exists show_sensitive_previews boolean not null default false,
  add column if not exists preferred_send_time time not null default '08:00';

-- ---------------------------------------------------------------------------
-- Data export + deletion (UK GDPR rights)
-- ---------------------------------------------------------------------------
create or replace function public.export_cycle_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select jsonb_build_object(
    'exported_at', now(),
    'menstrual_profile', (select to_jsonb(p) from public.menstrual_profiles p where p.user_id = v_user),
    'period_logs', coalesce((select jsonb_agg(to_jsonb(l) order by l.start_date)
                             from public.period_logs l where l.user_id = v_user), '[]'::jsonb),
    'period_log_revisions', coalesce((select jsonb_agg(to_jsonb(r) order by r.changed_at)
                             from public.period_log_revisions r where r.user_id = v_user), '[]'::jsonb),
    'menstrual_cycles', coalesce((select jsonb_agg(to_jsonb(c) order by c.start_date)
                             from public.menstrual_cycles c where c.user_id = v_user), '[]'::jsonb),
    'day_logs', coalesce((select jsonb_agg(to_jsonb(d) order by d.log_date)
                             from public.cycle_day_logs d where d.user_id = v_user), '[]'::jsonb),
    'symptoms', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at)
                             from public.cycle_symptoms s where s.user_id = v_user), '[]'::jsonb),
    'predictions', coalesce((select jsonb_agg(to_jsonb(pr) order by pr.created_at)
                             from public.cycle_predictions pr where pr.user_id = v_user), '[]'::jsonb),
    'assessments', coalesce((select jsonb_agg(jsonb_build_object(
                               'id', a.id, 'days_late', a.days_late,
                               'answers', public.cycle_decrypt(a.answers_encrypted),
                               'guidance_codes', a.guidance_codes, 'created_at', a.created_at)
                               order by a.created_at)
                             from public.cycle_assessments a where a.user_id = v_user), '[]'::jsonb),
    'sexual_activity', coalesce((select jsonb_agg(jsonb_build_object(
                               'id', s.id, 'activity_date', s.activity_date,
                               'details', public.cycle_decrypt(s.payload), 'created_at', s.created_at)
                               order by s.activity_date)
                             from public.sexual_activity_logs s where s.user_id = v_user), '[]'::jsonb),
    'audit_log', coalesce((select jsonb_agg(to_jsonb(au) order by au.created_at)
                             from public.cycle_audit_log au where au.user_id = v_user), '[]'::jsonb)
  ) into v_result;

  perform public.log_cycle_audit(v_user, 'export', 'cycle_data', null);
  return v_result;
end;
$$;

create or replace function public.delete_cycle_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  delete from public.sexual_activity_logs where user_id = v_user;
  delete from public.cycle_assessments where user_id = v_user;
  delete from public.cycle_symptoms where user_id = v_user;
  delete from public.cycle_day_logs where user_id = v_user;
  delete from public.cycle_predictions where user_id = v_user;
  delete from public.menstrual_cycles where user_id = v_user;
  delete from public.period_logs where user_id = v_user;
  delete from public.period_log_revisions where user_id = v_user;
  delete from public.menstrual_profiles where user_id = v_user;
  delete from public.cycle_settings where user_id = v_user;
  delete from public.cycle_audit_log where user_id = v_user;

  perform public.log_cycle_audit(v_user, 'delete_all', 'cycle_data', null);
end;
$$;

revoke all on function public.export_cycle_data() from public, anon;
revoke all on function public.delete_cycle_data() from public, anon;
grant execute on function public.export_cycle_data() to authenticated;
grant execute on function public.delete_cycle_data() to authenticated;
