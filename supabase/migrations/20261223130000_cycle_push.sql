-- Cycle Intelligence — Phase 2: proactive server push notifications.
--
-- Flow:
--   client records a prediction → trigger → plan_cycle_notifications(user)
--   → scheduled_notifications rows (UTC send_at, dedupe per user/day)
--   pg_cron (every 5 min) → dispatch_cycle_notifications() → pg_net POST
--   → Edge Function `cycle-notify` → Expo Push API (tickets + receipts).
--
-- Privacy: lock-screen copy is neutral unless the user enables
-- show_sensitive_previews. Sexual-activity data is never used here.
-- Additive only.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Push tokens (writes only via RPC so a device can move between accounts)
-- ---------------------------------------------------------------------------
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  expo_push_token text not null unique
    check (expo_push_token ~ '^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,}\]$'),
  platform text not null check (platform in ('ios', 'android', 'web')),
  device_name text check (char_length(device_name) <= 120),
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists push_tokens_user_active_idx
  on public.push_tokens (user_id) where is_active;

alter table public.push_tokens enable row level security;

drop policy if exists push_tokens_select_own on public.push_tokens;
create policy push_tokens_select_own on public.push_tokens
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.push_tokens from anon, authenticated;
grant select on public.push_tokens to authenticated;

create or replace function public.register_push_token(
  p_token text,
  p_platform text,
  p_device_name text default null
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
  insert into public.push_tokens (user_id, expo_push_token, platform, device_name, is_active, last_seen_at)
  values (v_user, p_token, p_platform, left(p_device_name, 120), true, now())
  on conflict (expo_push_token) do update set
    user_id = excluded.user_id,
    platform = excluded.platform,
    device_name = excluded.device_name,
    is_active = true,
    last_seen_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.deactivate_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.push_tokens
  set is_active = false
  where expo_push_token = p_token
    and user_id = auth.uid();
end;
$$;

revoke all on function public.register_push_token(text, text, text) from public, anon;
revoke all on function public.deactivate_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;
grant execute on function public.deactivate_push_token(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Notification templates (seeded from src/content/cycle/notificationTemplates.ts)
-- ---------------------------------------------------------------------------
create table if not exists public.notification_content (
  content_key text not null check (content_key ~ '^[a-z0-9_]{2,80}$'),
  locale text not null default 'en' check (locale in ('en', 'ig', 'yo', 'ha', 'pcm')),
  category text not null,
  anchor text not null check (anchor in (
    'next_period_start', 'cycle_start', 'fertile_start', 'ovulation',
    'estimated_period_end', 'open_period_estimated_end', 'daily'
  )),
  offset_days int not null default 0 check (offset_days between -30 and 60),
  phase public.cycle_phase,
  title text not null check (char_length(title) <= 120),
  body text not null check (char_length(body) <= 400),
  private_body text not null check (char_length(private_body) <= 200),
  href text not null check (href ~ '^/'),
  educational boolean not null default true,
  requires_pms_history boolean not null default false,
  sort_order int not null default 0,
  clinically_reviewed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (content_key, locale),
  check (anchor <> 'daily' or phase is not null)
);

drop trigger if exists notification_content_updated_at on public.notification_content;
create trigger notification_content_updated_at
  before update on public.notification_content
  for each row execute function public.set_updated_at();

alter table public.notification_content enable row level security;

drop policy if exists notification_content_read on public.notification_content;
create policy notification_content_read on public.notification_content
  for select to authenticated
  using (true);

revoke all on public.notification_content from anon, authenticated;
grant select on public.notification_content to authenticated;

-- ---------------------------------------------------------------------------
-- Scheduled notifications (queue)
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.scheduled_notification_status as enum
    ('pending', 'sending', 'sent', 'cancelled', 'failed', 'skipped');
exception when duplicate_object then null; end $$;

create table if not exists public.scheduled_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  prediction_id uuid references public.cycle_predictions (id) on delete set null,
  content_key text not null,
  category text not null,
  priority int not null default 1,
  local_date date not null,
  send_at timestamptz not null,
  title text not null,
  body text not null,
  href text not null,
  dedupe_key text not null unique,
  status public.scheduled_notification_status not null default 'pending',
  attempts int not null default 0,
  last_error text,
  expo_tickets jsonb not null default '[]'::jsonb,
  receipt_checked_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists scheduled_notifications_due_idx
  on public.scheduled_notifications (send_at) where status = 'pending';
create index if not exists scheduled_notifications_user_idx
  on public.scheduled_notifications (user_id, send_at);
create index if not exists scheduled_notifications_receipts_idx
  on public.scheduled_notifications (sent_at)
  where status = 'sent' and receipt_checked_at is null;

drop trigger if exists scheduled_notifications_updated_at on public.scheduled_notifications;
create trigger scheduled_notifications_updated_at
  before update on public.scheduled_notifications
  for each row execute function public.set_updated_at();

alter table public.scheduled_notifications enable row level security;

drop policy if exists scheduled_notifications_select_own on public.scheduled_notifications;
create policy scheduled_notifications_select_own on public.scheduled_notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.scheduled_notifications from anon, authenticated;
grant select on public.scheduled_notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Planner (mirrors src/lib/cycle/reminders.ts)
-- ---------------------------------------------------------------------------
create or replace function public.plan_cycle_notifications(p_user_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefs public.notification_preferences%rowtype;
  v_pred public.cycle_predictions%rowtype;
  v_profile_tz text;
  v_tz text;
  v_today date;
  v_send time;
  v_qs time;
  v_qe time;
  v_mode public.cycle_notification_mode;
  v_cats text[];
  v_sensitive boolean;
  v_paused timestamptz;
  v_open_start date;
  v_pms boolean;
  v_period_end date;
  v_keys text[];
  v_count int;
  c_important constant text[] := array[
    'period_approaching', 'period_started', 'period_logging',
    'delayed_period', 'health_alerts', 'pregnancy_awareness'
  ];
begin
  select * into v_pred
  from public.cycle_predictions
  where user_id = p_user_id and superseded_at is null;

  select * into v_prefs
  from public.notification_preferences
  where user_id = p_user_id;

  if v_pred.id is null
     or not coalesce(v_prefs.cycle_reminders, true)
     or not exists (select 1 from public.push_tokens t where t.user_id = p_user_id and t.is_active)
  then
    update public.scheduled_notifications
    set status = 'cancelled', last_error = 'replanned'
    where user_id = p_user_id and status = 'pending';
    return 0;
  end if;

  select timezone into v_profile_tz from public.menstrual_profiles where user_id = p_user_id;
  v_tz := coalesce(nullif(v_prefs.timezone, ''), v_profile_tz, 'Africa/Lagos');
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    v_tz := 'Africa/Lagos';
  end if;

  v_today := (now() at time zone v_tz)::date;
  v_send := coalesce(v_prefs.preferred_send_time, time '08:00');
  v_qs := v_prefs.quiet_hours_start;
  v_qe := v_prefs.quiet_hours_end;
  if v_qs is not null and v_qe is not null and v_qs <> v_qe then
    if (v_qs < v_qe and v_send >= v_qs and v_send < v_qe)
       or (v_qs > v_qe and (v_send >= v_qs or v_send < v_qe)) then
      v_send := v_qe;
    end if;
  end if;

  v_mode := coalesce(v_prefs.cycle_mode, 'phase_based');
  v_cats := coalesce(v_prefs.cycle_categories, array[
    'period_approaching', 'period_started', 'period_logging', 'hygiene', 'pms_preparation',
    'pms_management', 'follicular', 'ovulation', 'fertility_awareness', 'nutrition',
    'exercise', 'sleep_wellbeing', 'sexual_health', 'pregnancy_awareness',
    'delayed_period', 'health_alerts'
  ]);
  v_sensitive := coalesce(v_prefs.show_sensitive_previews, false);
  v_paused := v_prefs.paused_until;
  v_period_end := v_pred.based_on_cycle_start + v_pred.period_length - 1;

  select l.start_date into v_open_start
  from public.period_logs l
  where l.user_id = p_user_id
    and not l.is_deleted
    and l.end_date is null
    and l.start_date between v_today - 9 and v_today
  order by l.start_date desc
  limit 1;

  select exists (
    select 1
    from public.symptom_history h
    where h.user_id = p_user_id
      and h.days_before_next_period between 1 and 7
    group by h.symptom_code
    having count(distinct h.cycle_start_date) >= 2
  ) into v_pms;

  with anchored as (
    select
      t.content_key, t.category, t.title, t.body, t.private_body, t.href, t.educational, t.sort_order,
      case t.anchor
        when 'next_period_start' then v_pred.next_period_start
        when 'cycle_start' then v_pred.based_on_cycle_start
        when 'fertile_start' then v_pred.fertile_start
        when 'ovulation' then v_pred.ovulation_date
        when 'estimated_period_end' then v_period_end
        when 'open_period_estimated_end' then v_open_start + v_pred.period_length - 1
      end + t.offset_days as local_date,
      case when t.category = any (c_important) then 0 else 1 end as priority
    from public.notification_content t
    where t.locale = 'en'
      and t.anchor <> 'daily'
      and (not t.requires_pms_history or v_pms)
  ),
  days as (
    select
      d::date as local_date,
      (d::date - v_pred.based_on_cycle_start + 1) as cycle_day,
      case
        when d::date >= v_pred.next_period_start or d::date < v_pred.based_on_cycle_start then null
        when d::date <= v_period_end then 'menstrual'
        when v_pred.ovulation_date is not null and abs(d::date - v_pred.ovulation_date) <= 1 then 'ovulatory'
        when v_pred.ovulation_date is not null and d::date < v_pred.ovulation_date then 'follicular'
        else 'luteal'
      end::public.cycle_phase as phase
    from generate_series(v_today::timestamp, (v_today + 13)::timestamp, interval '1 day') d
    where v_mode = 'daily_tips'
  ),
  tips as (
    select t.*, count(*) over (partition by t.phase) as n
    from public.notification_content t
    where t.locale = 'en' and t.anchor = 'daily'
  ),
  daily as (
    select
      t.content_key, t.category, t.title, t.body, t.private_body, t.href, t.educational,
      1000 + t.sort_order as sort_order, d.local_date, 1 as priority
    from days d
    join tips t on t.phase = d.phase and t.sort_order = (d.cycle_day % t.n)
  ),
  candidates as (
    select * from anchored
    union all
    select content_key, category, title, body, private_body, href, educational, sort_order, local_date, priority
    from daily
  ),
  filtered as (
    select
      c.*,
      ((c.local_date + v_send)::timestamp at time zone v_tz) as send_at
    from candidates c
    where c.local_date is not null
      and c.local_date between v_today and v_today + 45
      and c.category = any (v_cats)
      and not (c.educational and v_mode = 'important_only')
  ),
  ranked as (
    select f.*, row_number() over (partition by f.local_date order by f.priority, f.sort_order) as rn
    from filtered f
    where f.send_at > now()
      and (v_paused is null or f.send_at >= v_paused)
  ),
  upserted as (
    insert into public.scheduled_notifications as s
      (user_id, prediction_id, content_key, category, priority, local_date, send_at,
       title, body, href, dedupe_key, status, attempts, last_error)
    select
      p_user_id, v_pred.id, r.content_key, r.category, r.priority, r.local_date, r.send_at,
      case when v_sensitive then r.title else 'Nneka' end,
      case when v_sensitive then
        replace(replace(r.body, '{next_period}', to_char(v_pred.next_period_start, 'FMDD Mon')),
                '{symptoms}', 'some symptoms')
      else r.private_body end,
      r.href,
      p_user_id::text || ':cycle:' || r.local_date::text,
      'pending', 0, null
    from ranked r
    where r.rn = 1
    on conflict (dedupe_key) do update set
      prediction_id = excluded.prediction_id,
      content_key = excluded.content_key,
      category = excluded.category,
      priority = excluded.priority,
      send_at = excluded.send_at,
      title = excluded.title,
      body = excluded.body,
      href = excluded.href,
      status = 'pending',
      last_error = null
    where s.status in ('pending', 'cancelled')
    returning s.dedupe_key
  )
  select coalesce(array_agg(dedupe_key), '{}') into v_keys from upserted;

  update public.scheduled_notifications
  set status = 'cancelled', last_error = 'replanned'
  where user_id = p_user_id
    and status = 'pending'
    and not (dedupe_key = any (v_keys));

  v_count := coalesce(array_length(v_keys, 1), 0);
  return v_count;
end;
$$;

revoke all on function public.plan_cycle_notifications(uuid) from public, anon, authenticated;

-- Daily re-plan keeps the 45-day horizon and daily tips rolling.
create or replace function public.replan_all_cycle_notifications()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_total int := 0;
begin
  for v_user in
    select distinct t.user_id from public.push_tokens t where t.is_active
  loop
    begin
      v_total := v_total + public.plan_cycle_notifications(v_user);
    exception when others then
      raise warning 'plan_cycle_notifications failed for a user: %', sqlerrm;
    end;
  end loop;
  return v_total;
end;
$$;

revoke all on function public.replan_all_cycle_notifications() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Triggers that re-plan
-- ---------------------------------------------------------------------------
create or replace function public.trg_plan_cycle_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    if tg_table_name = 'push_tokens' and tg_op = 'UPDATE' and old.user_id <> new.user_id then
      perform public.plan_cycle_notifications(old.user_id);
    end if;
    perform public.plan_cycle_notifications(new.user_id);
  exception when others then
    -- Planning must never block the user's write.
    raise warning 'cycle notification planning failed: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke all on function public.trg_plan_cycle_notifications() from public, anon, authenticated;

drop trigger if exists cycle_predictions_plan_notifications on public.cycle_predictions;
create trigger cycle_predictions_plan_notifications
  after insert on public.cycle_predictions
  for each row execute function public.trg_plan_cycle_notifications();

drop trigger if exists notification_preferences_plan_notifications on public.notification_preferences;
create trigger notification_preferences_plan_notifications
  after insert or update of cycle_reminders, cycle_mode, cycle_categories, quiet_hours_start,
    quiet_hours_end, paused_until, timezone, show_sensitive_previews, preferred_send_time
  on public.notification_preferences
  for each row execute function public.trg_plan_cycle_notifications();

drop trigger if exists push_tokens_plan_notifications on public.push_tokens;
create trigger push_tokens_plan_notifications
  after insert or update of is_active, user_id on public.push_tokens
  for each row execute function public.trg_plan_cycle_notifications();

drop trigger if exists period_logs_plan_notifications on public.period_logs;
create trigger period_logs_plan_notifications
  after update of end_date on public.period_logs
  for each row execute function public.trg_plan_cycle_notifications();

-- ---------------------------------------------------------------------------
-- Dispatch (service role only) — used by the cycle-notify Edge Function
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'cycle_notify_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'cycle_notify_secret',
      'Shared secret between pg_cron and the cycle-notify Edge Function'
    );
  end if;
end $$;

create or replace function public.cycle_notify_secret_ok(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'cycle_notify_secret'
      and decrypted_secret = p_secret
      and coalesce(p_secret, '') <> ''
  );
$$;

create or replace function public.claim_due_cycle_notifications(p_limit int default 300)
returns table (
  id uuid,
  user_id uuid,
  title text,
  body text,
  href text,
  category text,
  tokens text[]
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Too late to be useful (e.g. dispatcher outage): skip rather than send stale reminders.
  update public.scheduled_notifications s
  set status = 'skipped', last_error = 'overdue'
  where s.status = 'pending' and s.send_at < now() - interval '12 hours';

  -- Recover rows stuck mid-send.
  update public.scheduled_notifications s
  set status = case when s.attempts >= 3 then 'failed'::public.scheduled_notification_status
                    else 'pending'::public.scheduled_notification_status end,
      last_error = 'send timed out'
  where s.status = 'sending' and s.updated_at < now() - interval '15 minutes';

  return query
  with due as (
    select s.id
    from public.scheduled_notifications s
    where s.status = 'pending' and s.send_at <= now()
    order by s.send_at
    limit greatest(1, least(p_limit, 1000))
    for update skip locked
  ),
  claimed as (
    update public.scheduled_notifications s
    set status = 'sending', attempts = s.attempts + 1
    from due
    where s.id = due.id
    returning s.id, s.user_id, s.title, s.body, s.href, s.category
  )
  select c.id, c.user_id, c.title, c.body, c.href, c.category,
         coalesce((select array_agg(t.expo_push_token)
                   from public.push_tokens t
                   where t.user_id = c.user_id and t.is_active), '{}')
  from claimed c;
end;
$$;

revoke all on function public.cycle_notify_secret_ok(text) from public, anon, authenticated;
revoke all on function public.claim_due_cycle_notifications(int) from public, anon, authenticated;
grant execute on function public.cycle_notify_secret_ok(text) to service_role;
grant execute on function public.claim_due_cycle_notifications(int) to service_role;
grant execute on function public.plan_cycle_notifications(uuid) to service_role;
grant execute on function public.replan_all_cycle_notifications() to service_role;

-- Called by pg_cron. The function URL is project-specific, so it is stored in
-- Vault as `cycle_notify_url` (set once per environment, see docs).
create or replace function public.dispatch_cycle_notifications()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (
    select 1 from public.scheduled_notifications
    where (status = 'pending' and send_at <= now())
       or (status = 'sent' and receipt_checked_at is null and sent_at < now() - interval '15 minutes')
  ) then
    return null;
  end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'cycle_notify_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cycle_notify_secret';
  if v_url is null or v_secret is null then
    raise warning 'cycle_notify_url or cycle_notify_secret missing from Vault';
    return null;
  end if;

  return net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cycle-notify-secret', v_secret),
    body := jsonb_build_object('source', 'pg_cron'),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function public.dispatch_cycle_notifications() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'cycle-notify-dispatch') then
    perform cron.unschedule('cycle-notify-dispatch');
  end if;
  if exists (select 1 from cron.job where jobname = 'cycle-notify-replan') then
    perform cron.unschedule('cycle-notify-replan');
  end if;
end $$;

select cron.schedule('cycle-notify-dispatch', '*/5 * * * *', $$select public.dispatch_cycle_notifications();$$);
select cron.schedule('cycle-notify-replan', '30 0 * * *', $$select public.replan_all_cycle_notifications();$$);

-- ---------------------------------------------------------------------------
-- Data rights: include push data in export / delete
-- ---------------------------------------------------------------------------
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

  delete from public.scheduled_notifications where user_id = v_user;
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

revoke all on function public.delete_cycle_data() from public, anon;
grant execute on function public.delete_cycle_data() to authenticated;
