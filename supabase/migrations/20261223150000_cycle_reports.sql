-- Nneka Cycle Intelligence — Phase 3
-- Health reports (3 / 6 months), doctor sharing with connected providers,
-- mood diary fields, learning-centre media fields, and updated export/delete.
-- Additive only.

-- ---------------------------------------------------------------------------
-- Mood diary (stored on the existing daily log; separate from day-log notes)
-- ---------------------------------------------------------------------------
alter table public.cycle_day_logs
  add column if not exists mood_tags text[] not null default '{}',
  add column if not exists mood_note text;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_mood_tags_check
    check (
      cardinality(mood_tags) <= 12
      and array_to_string(mood_tags, ',') ~ '^([a-z_]{2,32}(,[a-z_]{2,32})*)?$'
    );
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_mood_note_check
    check (mood_note is null or length(mood_note) <= 1000);
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Learning centre media + references
-- ---------------------------------------------------------------------------
alter table public.educational_content
  add column if not exists video_url text,
  add column if not exists video_duration_seconds int,
  add column if not exists references_json jsonb not null default '[]'::jsonb;

do $$ begin
  alter table public.educational_content
    add constraint educational_content_video_url_check
    check (video_url is null or video_url ~ '^https://');
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.educational_content
    add constraint educational_content_video_duration_check
    check (video_duration_seconds is null or video_duration_seconds between 1 and 7200);
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Health reports (summaries of self-reported logs; never the private log)
-- ---------------------------------------------------------------------------
create table if not exists public.cycle_health_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  period_months smallint not null check (period_months in (3, 6)),
  range_start date not null,
  range_end date not null,
  summary jsonb not null,
  created_at timestamptz not null default now(),
  check (range_end >= range_start),
  check (pg_column_size(summary) <= 65536),
  check (not (summary ? 'sexual_activity'))
);

create index if not exists cycle_health_reports_user_created_idx
  on public.cycle_health_reports (user_id, created_at desc);

alter table public.cycle_health_reports enable row level security;

create table if not exists public.cycle_report_shares (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.cycle_health_reports (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider_id uuid not null references public.providers (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked_at timestamptz,
  check (expires_at > created_at and expires_at <= created_at + interval '90 days'),
  unique (report_id, provider_id)
);

create index if not exists cycle_report_shares_provider_idx
  on public.cycle_report_shares (provider_id, created_at desc);
create index if not exists cycle_report_shares_user_idx
  on public.cycle_report_shares (user_id, created_at desc);

alter table public.cycle_report_shares enable row level security;

-- Provider ids for the signed-in user (definer avoids RLS recursion on providers).
create or replace function public.current_provider_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.providers p where p.user_id = (select auth.uid());
$$;

revoke all on function public.current_provider_ids() from public, anon;
grant execute on function public.current_provider_ids() to authenticated;

-- Reports: owners manage; providers read only via an active, unexpired share
-- from a mother with an active care connection.
create policy "Users read own cycle reports"
  on public.cycle_health_reports for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users create own cycle reports"
  on public.cycle_health_reports for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users delete own cycle reports"
  on public.cycle_health_reports for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Providers read shared cycle reports"
  on public.cycle_health_reports for select
  to authenticated
  using (
    exists (
      select 1
      from public.cycle_report_shares s
      join public.care_connections cc
        on cc.provider_id = s.provider_id
       and cc.mother_user_id = s.user_id
       and cc.status = 'active'
      where s.report_id = cycle_health_reports.id
        and s.revoked_at is null
        and s.expires_at > now()
        and s.provider_id in (select public.current_provider_ids())
    )
  );

revoke all on public.cycle_health_reports from anon, authenticated;
grant select, insert, delete on public.cycle_health_reports to authenticated;

-- Shares: owners create (only to an actively connected provider) and revoke.
create policy "Users read own report shares"
  on public.cycle_report_shares for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Providers read report shares addressed to them"
  on public.cycle_report_shares for select
  to authenticated
  using (provider_id in (select public.current_provider_ids()));

create policy "Users share own reports with connected providers"
  on public.cycle_report_shares for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and revoked_at is null
    and exists (
      select 1 from public.cycle_health_reports r
      where r.id = report_id and r.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.care_connections cc
      where cc.mother_user_id = (select auth.uid())
        and cc.provider_id = cycle_report_shares.provider_id
        and cc.status = 'active'
    )
  );

create policy "Users revoke own report shares"
  on public.cycle_report_shares for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and revoked_at is not null);

create policy "Users delete own report shares"
  on public.cycle_report_shares for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.cycle_report_shares from anon, authenticated;
grant select, insert, delete on public.cycle_report_shares to authenticated;
grant update (revoked_at) on public.cycle_report_shares to authenticated;

-- Shared report owners: providers need a display name for shared reports only.
create or replace function public.list_shared_cycle_reports()
returns table (
  share_id uuid,
  report_id uuid,
  patient_name text,
  period_months smallint,
  range_start date,
  range_end date,
  summary jsonb,
  shared_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, r.id, pr.full_name, r.period_months, r.range_start, r.range_end,
         r.summary, s.created_at, s.expires_at
  from public.cycle_report_shares s
  join public.cycle_health_reports r on r.id = s.report_id and r.user_id = s.user_id
  join public.providers pv on pv.id = s.provider_id and pv.user_id = (select auth.uid())
  join public.care_connections cc
    on cc.provider_id = s.provider_id
   and cc.mother_user_id = s.user_id
   and cc.status = 'active'
  left join public.profiles pr on pr.id = s.user_id
  where s.revoked_at is null
    and s.expires_at > now()
  order by s.created_at desc;
$$;

revoke all on function public.list_shared_cycle_reports() from public, anon;
grant execute on function public.list_shared_cycle_reports() to authenticated;

-- Audit (metadata only).
drop trigger if exists cycle_health_reports_audit on public.cycle_health_reports;
create trigger cycle_health_reports_audit
  after insert or delete on public.cycle_health_reports
  for each row execute function public.cycle_audit_trigger();

drop trigger if exists cycle_report_shares_audit on public.cycle_report_shares;
create trigger cycle_report_shares_audit
  after insert or update or delete on public.cycle_report_shares
  for each row execute function public.cycle_audit_trigger();

-- ---------------------------------------------------------------------------
-- Data export + deletion now cover reports, shares and scheduled notifications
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
    'health_reports', coalesce((select jsonb_agg(to_jsonb(hr) order by hr.created_at)
                             from public.cycle_health_reports hr where hr.user_id = v_user), '[]'::jsonb),
    'report_shares', coalesce((select jsonb_agg(to_jsonb(rs) order by rs.created_at)
                             from public.cycle_report_shares rs where rs.user_id = v_user), '[]'::jsonb),
    'scheduled_notifications', coalesce((select jsonb_agg(jsonb_build_object(
                               'id', n.id, 'category', n.category, 'local_date', n.local_date,
                               'send_at', n.send_at, 'status', n.status, 'title', n.title, 'body', n.body)
                               order by n.send_at)
                             from public.scheduled_notifications n where n.user_id = v_user), '[]'::jsonb),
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

  delete from public.cycle_report_shares where user_id = v_user;
  delete from public.cycle_health_reports where user_id = v_user;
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

revoke all on function public.export_cycle_data() from public, anon;
revoke all on function public.delete_cycle_data() from public, anon;
grant execute on function public.export_cycle_data() to authenticated;
grant execute on function public.delete_cycle_data() to authenticated;
