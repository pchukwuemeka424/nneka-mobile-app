-- Publish every live app table to Supabase Realtime (postgres_changes).
-- Idempotent: skips tables that are missing or already published. RLS still filters rows per user.
do $$
declare
  tbl text;
  tables text[] := array[
    'profiles',
    'pregnancies',
    'appointments',
    'check_ins',
    'care_connections',
    'providers',
    'provider_availability',
    'hospitals',
    'emergency_contacts',
    'emergency_profiles',
    'sos_events',
    'notification_preferences',
    'conversations',
    'chat_messages',
    'booking_refunds',
    'provider_wallets',
    'provider_earnings',
    'provider_bank_accounts',
    'provider_withdrawals',
    'kick_sessions',
    'contractions',
    'baby_care_progress',
    'baby_immunizations',
    'baby_clinic_visits',
    'baby_growth_logs',
    'baby_feed_logs',
    'baby_illness_logs',
    'birth_preparedness_plans',
    'omugwo_progress',
    'caregiver_invites',
    'postpartum_mood_logs',
    'cycle_settings',
    'period_logs',
    'menstrual_profiles',
    'menstrual_cycles',
    'cycle_day_logs',
    'cycle_symptoms',
    'cycle_predictions',
    'sexual_activity_logs',
    'cycle_health_reports',
    'cycle_report_shares'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  foreach tbl in array tables loop
    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = tbl
    ) and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
