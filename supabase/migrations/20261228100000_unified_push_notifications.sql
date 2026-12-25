-- Unified server push notifications for pregnancy, baby care, Omugwo,
-- appointments, journey, warm encouragement, timeline, and baby week-by-week.
-- Additive only.

-- 1. New reminder preference toggles
alter table public.notification_preferences
  add column if not exists warm_messages boolean not null default true,
  add column if not exists pregnancy_timeline_reminders boolean not null default true,
  add column if not exists baby_weekly_updates boolean not null default true;

-- 2. Generalize scheduled_notifications beyond cycle-only pushes
alter table public.scheduled_notifications
  add column if not exists kind text not null default 'cycle',
  add column if not exists channel_id text not null default 'cycle';

create index if not exists scheduled_notifications_user_kind_idx
  on public.scheduled_notifications (user_id, kind)
  where status = 'pending';

-- 3. Update claim_due_cycle_notifications to return kind and channel_id
drop function if exists public.claim_due_cycle_notifications(integer);

create or replace function public.claim_due_cycle_notifications(p_limit integer default 300)
returns table(
  id uuid,
  user_id uuid,
  title text,
  body text,
  href text,
  category text,
  kind text,
  channel_id text,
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
    returning s.id, s.user_id, s.title, s.body, s.href, s.category, s.kind, s.channel_id
  )
  select c.id, c.user_id, c.title, c.body, c.href, c.category, c.kind, c.channel_id,
         coalesce((select array_agg(t.expo_push_token)
                   from public.push_tokens t
                   where t.user_id = c.user_id and t.is_active), '{}')
  from claimed c;
end;
$$;

revoke all on function public.claim_due_cycle_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_due_cycle_notifications(integer) to service_role;

-- 4. Client-to-server sync RPC for non-cycle reminder kinds
create or replace function public.sync_scheduled_notifications(
  p_kinds text[],
  p_items jsonb
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kinds text[];
  v_keys text[];
  v_count int;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  -- Never allow this RPC to touch server-planned cycle notifications.
  select coalesce(array_agg(k), '{}')
  into v_kinds
  from unnest(coalesce(p_kinds, '{}')) as k
  where k <> 'cycle' and char_length(k) between 1 and 60;

  if cardinality(v_kinds) = 0 then
    return 0;
  end if;

  with parsed as (
    select
      left(coalesce(item->>'kind', ''), 60) as kind,
      left(coalesce(item->>'channel_id', item->>'kind', 'default'), 60) as channel_id,
      left(coalesce(item->>'content_key', item->>'kind', 'reminder'), 80) as content_key,
      left(coalesce(item->>'category', item->>'kind', 'reminder'), 60) as category,
      coalesce((item->>'priority')::int, 2) as priority,
      (item->>'send_at')::timestamptz as send_at,
      coalesce((item->>'local_date')::date, ((item->>'send_at')::timestamptz)::date) as local_date,
      left(coalesce(item->>'title', 'Nneka'), 160) as title,
      left(coalesce(item->>'body', ''), 500) as body,
      left(coalesce(item->>'href', '/'), 200) as href,
      v_uid::text || ':' || left(coalesce(item->>'key', ''), 120) as dedupe_key
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as item
    where coalesce(item->>'kind', '') = any (v_kinds)
      and coalesce(item->>'key', '') <> ''
      and coalesce(item->>'send_at', '') <> ''
      and (item->>'send_at')::timestamptz > now()
    order by (item->>'send_at')::timestamptz asc
    limit 200
  ),
  upserted as (
    insert into public.scheduled_notifications as s
      (user_id, prediction_id, content_key, category, kind, channel_id, priority,
       local_date, send_at, title, body, href, dedupe_key, status, attempts, last_error)
    select
      v_uid, null, p.content_key, p.category, p.kind, p.channel_id, p.priority,
      p.local_date, p.send_at, p.title, p.body, p.href, p.dedupe_key, 'pending', 0, null
    from parsed p
    on conflict (dedupe_key) do update set
      content_key = excluded.content_key,
      category = excluded.category,
      kind = excluded.kind,
      channel_id = excluded.channel_id,
      priority = excluded.priority,
      local_date = excluded.local_date,
      send_at = excluded.send_at,
      title = excluded.title,
      body = excluded.body,
      href = excluded.href,
      status = 'pending',
      last_error = null
    where s.user_id = v_uid
      and s.status in ('pending', 'cancelled')
    returning s.dedupe_key
  )
  select coalesce(array_agg(dedupe_key), '{}') into v_keys from upserted;

  update public.scheduled_notifications
  set status = 'cancelled', last_error = 'replanned'
  where user_id = v_uid
    and kind = any (v_kinds)
    and status = 'pending'
    and not (dedupe_key = any (v_keys));

  v_count := coalesce(array_length(v_keys, 1), 0);
  return v_count;
end;
$$;

revoke all on function public.sync_scheduled_notifications(text[], jsonb) from public, anon;
grant execute on function public.sync_scheduled_notifications(text[], jsonb) to authenticated;

-- 5. The cycle planner must only cancel its own (cycle) rows, never the
-- pregnancy / baby / omugwo rows synced through sync_scheduled_notifications.
do $$
declare
  v_def text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.plan_cycle_notifications(uuid)'::regprocedure);
  v_new := replace(
    v_def,
    'where user_id = p_user_id and status = ''pending'';',
    'where user_id = p_user_id and status = ''pending'' and kind = ''cycle'';'
  );
  v_new := replace(
    v_new,
    E'and status = ''pending''\n    and not (dedupe_key = any (v_keys));',
    E'and status = ''pending''\n    and kind = ''cycle''\n    and not (dedupe_key = any (v_keys));'
  );
  if (length(v_new) - length(replace(v_new, 'kind = ''cycle''', ''))) / length('kind = ''cycle''') <> 2 then
    raise exception 'plan_cycle_notifications cancel statements not found; patch manually';
  end if;
  execute v_new;
end;
$$;
