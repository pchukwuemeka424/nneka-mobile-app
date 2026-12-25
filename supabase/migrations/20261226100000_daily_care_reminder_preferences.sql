-- On-device reminder toggles for the daily pregnancy guide, kick counts and
-- labour/contraction tips. Additive only.

alter table public.notification_preferences
  add column if not exists daily_pregnancy_updates boolean not null default true,
  add column if not exists kick_reminders boolean not null default true,
  add column if not exists labour_prep_reminders boolean not null default true;
