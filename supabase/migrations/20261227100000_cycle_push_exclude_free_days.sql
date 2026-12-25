-- Cycle Intelligence — period day expectations, 1d-before-ovulation,
-- 2d-before-period in daily_summary mode, and exclusion of free calendar days.
--
-- Mirrors src/content/cycle/notificationTemplates.ts, src/lib/cycle/dailySummary.ts
-- and src/lib/cycle/reminders.ts — change both together.
-- CLINICAL REVIEW REQUIRED. Sexual-activity data is never used here.

insert into public.notification_content
  (content_key, locale, category, anchor, offset_days, phase, title, body, private_body, href,
   educational, requires_pms_history, sort_order)
values
  (
    'ovulation_approaching_1d',
    'en',
    'ovulation',
    'ovulation',
    -1,
    null,
    'Ovulation expected tomorrow',
    'Your estimated ovulation day is tomorrow. You may notice clearer, stretchy discharge. Calendar estimates are not contraception.',
    'You have a cycle update in Nneka.',
    '/cycle/learn/ovulation-cervical-mucus',
    false,
    false,
    8
  )
on conflict (content_key, locale) do update set
  category = excluded.category,
  anchor = excluded.anchor,
  offset_days = excluded.offset_days,
  title = excluded.title,
  body = excluded.body,
  private_body = excluded.private_body,
  href = excluded.href,
  educational = excluded.educational,
  requires_pms_history = excluded.requires_pms_history,
  sort_order = excluded.sort_order;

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
  v_nudge time := time '19:00';
  v_nudge_ok boolean;
  v_qs time;
  v_qe time;
  v_mode public.cycle_notification_mode;
  v_cats text[];
  v_sensitive boolean;
  v_paused timestamptz;
  v_open_start date;
  v_pms boolean;
  v_period_end date;
  v_summary_end date;
  v_keys text[];
  v_count int;
  c_important constant text[] := array[
    'period_approaching', 'period_started', 'period_logging',
    'delayed_period', 'health_alerts', 'pregnancy_awareness'
  ];
  c_summary_templates constant text[] := array[
    'period_approaching_2d',
    'ovulation_approaching_1d',
    'period_end_check',
    'pms_preparation_5d'
  ];
  c_late_tips constant text[] := array[
    'A late period is not a diagnosis — a test can tell you if you are pregnant.',
    'Has your period started? Log it to update your predictions.'
  ];
  c_period_expects constant text[] := array[
    'Flow may start light or heavy with lower belly cramps or fatigue.',
    'Flow and cramps are often at their heaviest today.',
    'Flow often begins to ease and cramps may feel milder.',
    'Flow is usually lighter and energy may start returning.',
    'Flow is typically tapering off to light bleeding or spotting.',
    'Light spotting or the final day of your period is common.',
    'Your period is usually wrapping up; check in if bleeding stays heavy.'
  ];
  c_period_tips constant text[] := array[
    'Use warmth on your lower belly, drink water and change pads regularly.',
    'Rest when you can, stay hydrated and eat iron-rich foods like beans or leafy greens.',
    'Gentle stretching or a short walk can ease stiffness and lift your mood.',
    'Pair iron-rich meals with vitamin C like orange or lime to support recovery.',
    'Keep up hydration and log when your bleeding stops to refine predictions.',
    'Wear breathable cotton underwear and log your end date once bleeding finishes.',
    'If bleeding lasts beyond 7 days or feels unusually heavy, consider speaking with a clinician.'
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
  v_nudge_ok := true;
  if v_qs is not null and v_qe is not null and v_qs <> v_qe then
    if (v_qs < v_qe and v_send >= v_qs and v_send < v_qe)
       or (v_qs > v_qe and (v_send >= v_qs or v_send < v_qe)) then
      v_send := v_qe;
    end if;
    if (v_qs < v_qe and v_nudge >= v_qs and v_nudge < v_qe)
       or (v_qs > v_qe and (v_nudge >= v_qs or v_nudge < v_qe)) then
      v_nudge_ok := false;
    end if;
  end if;

  v_mode := coalesce(v_prefs.cycle_mode, 'daily_summary');
  v_cats := coalesce(v_prefs.cycle_categories, array[
    'period_approaching', 'period_started', 'period_logging', 'hygiene', 'pms_preparation',
    'pms_management', 'follicular', 'ovulation', 'fertility_awareness', 'nutrition',
    'exercise', 'sleep_wellbeing', 'sexual_health', 'pregnancy_awareness',
    'delayed_period', 'health_alerts'
  ]);
  v_sensitive := coalesce(v_prefs.show_sensitive_previews, false);
  v_paused := v_prefs.paused_until;
  v_period_end := v_pred.based_on_cycle_start + v_pred.period_length - 1;

  select coalesce(
    (select l.end_date
     from public.period_logs l
     where l.user_id = p_user_id
       and not l.is_deleted
       and l.start_date = v_pred.based_on_cycle_start
     limit 1),
    v_period_end
  ) into v_summary_end;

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
      case when t.category = any (c_important) then 0 else 1 end as priority,
      'morning'::text as slot,
      false as summary
    from public.notification_content t
    where t.locale = 'en'
      and t.anchor <> 'daily'
      and (not t.requires_pms_history or v_pms)
      and (v_mode <> 'daily_summary' or t.content_key = any (c_summary_templates))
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
      1000 + t.sort_order as sort_order, d.local_date, 1 as priority,
      'morning'::text as slot, false as summary
    from days d
    join tips t on t.phase = d.phase and t.sort_order = (d.cycle_day % t.n)
  ),
  -- Mirrors isFreeCycleDay + buildDailyCycleSummary (excludes free calendar days).
  summary_days as (
    select
      d::date as local_date,
      (d::date - v_pred.based_on_cycle_start + 1) as cycle_day,
      (v_pred.next_period_start - d::date) as until_next
    from generate_series(v_today::timestamp, (v_today + 13)::timestamp, interval '1 day') d
    where v_mode = 'daily_summary'
      and d::date >= v_pred.based_on_cycle_start
      and v_pred.ovulation_date is not null
      and v_pred.fertile_start is not null
      and v_pred.fertile_end is not null
      and (
        (v_pred.next_period_start - d::date) <= 0
        or (v_pred.next_period_start - d::date) = 2
        or d::date <= v_summary_end
        or d::date = v_pred.ovulation_date - 1
        or d::date = v_pred.ovulation_date
      )
  ),
  summary_kind as (
    select
      sd.*,
      case
        when sd.until_next < 0 then 'late'
        when sd.until_next = 0 then 'due'
        when sd.local_date <= v_summary_end then 'menstrual'
        when sd.local_date < v_pred.fertile_start then 'before_fertile'
        when sd.local_date <= v_pred.fertile_end
          or abs(sd.local_date - v_pred.ovulation_date) <= 1 then 'fertile'
        else 'luteal'
      end as kind,
      case
        when sd.until_next < 0 then null
        when sd.local_date <= v_summary_end then 'menstrual'
        when abs(sd.local_date - v_pred.ovulation_date) <= 1 then 'ovulatory'
        when sd.local_date < v_pred.ovulation_date then 'follicular'
        else 'luteal'
      end::public.cycle_phase as phase
    from summary_days sd
  ),
  summary_text as (
    select
      sk.local_date,
      case sk.kind
        when 'late' then 'delayed_period'
        when 'due' then 'period_logging'
        when 'menstrual' then 'hygiene'
        when 'before_fertile' then 'follicular'
        when 'fertile' then 'fertility_awareness'
        else case when sk.until_next <= 3 then 'period_approaching' else 'sleep_wellbeing' end
      end as category,
      case sk.kind
        when 'late' then 'Period ' || public.cycle_day_count(-sk.until_next) || ' late'
        when 'due' then 'Period expected today'
        when 'menstrual' then 'Period day ' || sk.cycle_day::text
        when 'before_fertile' then 'Cycle day ' || sk.cycle_day::text
        when 'fertile' then case when sk.local_date = v_pred.ovulation_date
          then 'Ovulation day (estimate)' else 'Fertile window (estimate)' end
        else 'Next period in ' || public.cycle_day_count(sk.until_next)
      end as title,
      case sk.kind
        when 'late' then 'It was expected on ' || to_char(v_pred.next_period_start, 'FMDD Mon')
          || '. Cycles vary; if you have had unprotected sex, a pregnancy test can tell you more.'
        when 'due' then 'Has it started? Log it so your calendar stays accurate.'
        when 'menstrual' then c_period_expects[least(greatest(sk.cycle_day, 1), array_length(c_period_expects, 1))]
        when 'before_fertile' then 'Fertile window in ' || public.cycle_day_count(v_pred.fertile_start - sk.local_date)
          || ', ovulation in ' || public.cycle_day_count(greatest(0, v_pred.ovulation_date - sk.local_date))
          || ', next period in ' || public.cycle_day_count(sk.until_next)
          || ' (' || to_char(v_pred.next_period_start, 'FMDD Mon') || ').'
        when 'fertile' then
          case when sk.local_date < v_pred.ovulation_date
            then 'Ovulation in ' || public.cycle_day_count(v_pred.ovulation_date - sk.local_date) || '. '
            else '' end
          || 'Next period in ' || public.cycle_day_count(sk.until_next)
          || ' (' || to_char(v_pred.next_period_start, 'FMDD Mon') || '). Calendar estimates are not contraception.'
        else 'Around ' || to_char(v_pred.next_period_start, 'FMDD Mon') || '.'
      end as lead,
      case
        when sk.kind = 'menstrual' then c_period_tips[least(greatest(sk.cycle_day, 1), array_length(c_period_tips, 1))]
        when sk.phase is null then c_late_tips[(sk.cycle_day % array_length(c_late_tips, 1)) + 1]
        else (
          select t.body from tips t
          where t.phase = sk.phase and t.sort_order = (sk.cycle_day % t.n)
          limit 1
        )
      end as tip,
      case sk.kind
        when 'late' then 'Tap to log today.'
        when 'due' then null
        when 'menstrual' then 'Log your flow today.'
        else 'Log how you feel today.'
      end as action
    from summary_kind sk
  ),
  summary as (
    select
      'daily_summary'::text as content_key, st.category, st.title,
      concat_ws(' ', st.lead, 'Tip: ' || st.tip, st.action) as body,
      'Your daily cycle update is ready.'::text as private_body,
      '/cycle'::text as href, false as educational, 2000 as sort_order, st.local_date,
      2 as priority, 'morning'::text as slot, true as summary
    from summary_text st
  ),
  nudges as (
    select
      'daily_log_nudge'::text as content_key, 'period_logging'::text as category,
      'How are you feeling today?'::text as title,
      'Take a minute to log your flow, mood and symptoms.'::text as body,
      'Tap to update your Nneka log.'::text as private_body,
      '/cycle/day/' || sd.local_date::text as href, false as educational, 0 as sort_order, sd.local_date,
      0 as priority, 'evening'::text as slot, true as summary
    from summary_days sd
    where v_mode = 'daily_summary'
      and v_nudge_ok
      and not exists (
        select 1 from public.cycle_day_logs l
        where l.user_id = p_user_id and l.log_date = sd.local_date
      )
  ),
  candidates as (
    select content_key, category, title, body, private_body, href, educational, sort_order, local_date, priority, slot, summary
    from anchored
    union all
    select content_key, category, title, body, private_body, href, educational, sort_order, local_date, priority, slot, summary
    from daily
    union all
    select content_key, category, title, body, private_body, href, educational, sort_order, local_date, priority, slot, summary
    from summary
    union all
    select content_key, category, title, body, private_body, href, educational, sort_order, local_date, priority, slot, summary
    from nudges
  ),
  filtered as (
    select
      c.*,
      ((c.local_date + case when c.slot = 'evening' then v_nudge else v_send end)::timestamp
        at time zone v_tz) as send_at
    from candidates c
    where c.local_date is not null
      and c.local_date between v_today and v_today + 45
      and (c.summary or c.category = any (v_cats))
      and not (c.educational and v_mode = 'important_only')
  ),
  ranked as (
    select f.*, row_number() over (partition by f.local_date, f.slot order by f.priority, f.sort_order) as rn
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
      p_user_id::text || case when r.slot = 'evening' then ':cycle-nudge:' else ':cycle:' end
        || r.local_date::text,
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
grant execute on function public.plan_cycle_notifications(uuid) to service_role;
