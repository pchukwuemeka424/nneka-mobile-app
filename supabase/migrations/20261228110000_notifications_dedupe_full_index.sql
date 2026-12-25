-- ON CONFLICT (user_id, dedupe_key) cannot infer a partial unique index, so
-- server push inbox upserts were failing. NULL dedupe keys stay distinct.

create unique index if not exists notifications_user_dedupe_key_uidx
  on public.notifications (user_id, dedupe_key);

drop index if exists public.notifications_user_dedupe_uidx;

-- Backfill inbox entries for server pushes already delivered.
insert into public.notifications (user_id, title, body, href, kind, dedupe_key, data, created_at)
select
  s.user_id, s.title, s.body, s.href, s.kind,
  s.kind || ':' || s.id::text,
  jsonb_build_object('href', s.href, 'kind', s.kind, 'scheduled_notification_id', s.id),
  coalesce(s.sent_at, now())
from public.scheduled_notifications s
where s.status = 'sent'
on conflict (user_id, dedupe_key) do nothing;
