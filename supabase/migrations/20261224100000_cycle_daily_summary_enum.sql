-- Cycle Intelligence — daily summary notifications (part 1 of 2).
-- A new enum value cannot be used in the transaction that adds it, so this
-- runs on its own before 20261224100100_cycle_daily_summary.sql.
-- Additive only.

alter type public.cycle_notification_mode add value if not exists 'daily_summary';
