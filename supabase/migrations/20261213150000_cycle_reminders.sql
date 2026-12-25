-- Local cycle calendar notification preference

alter table public.notification_preferences
  add column if not exists cycle_reminders boolean not null default true;
