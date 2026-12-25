-- On-device reminder toggles for check-ins, antenatal visit prep, birth
-- preparation and postpartum mood. Additive only.

alter table public.notification_preferences
  add column if not exists checkin_reminders boolean not null default true,
  add column if not exists birth_prep_reminders boolean not null default true,
  add column if not exists anc_reminders boolean not null default true,
  add column if not exists postpartum_mood_reminders boolean not null default true;
