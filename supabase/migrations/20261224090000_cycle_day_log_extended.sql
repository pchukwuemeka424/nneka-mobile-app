-- Nneka Cycle Intelligence — extended daily log (Flo-style categories).
-- Discharge, pregnancy / ovulation tests, sex drive, sleep, water, weight, basal temperature.
-- Additive only. Existing RLS on cycle_day_logs (owner-only) covers the new columns,
-- and export_cycle_data / delete_cycle_data already operate on whole rows.

alter table public.cycle_day_logs
  add column if not exists discharge text,
  add column if not exists pregnancy_test text,
  add column if not exists ovulation_test text,
  add column if not exists sex_drive text,
  add column if not exists sleep_hours numeric(3,1),
  add column if not exists water_glasses smallint,
  add column if not exists weight_kg numeric(5,2),
  add column if not exists bbt_celsius numeric(4,2);

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_discharge_check
    check (discharge is null or discharge in
      ('none', 'sticky', 'creamy', 'watery', 'egg_white', 'spotting', 'unusual'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_pregnancy_test_check
    check (pregnancy_test is null or pregnancy_test in ('positive', 'negative', 'faint_line', 'not_taken'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_ovulation_test_check
    check (ovulation_test is null or ovulation_test in ('positive', 'negative', 'not_taken'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_sex_drive_check
    check (sex_drive is null or sex_drive in ('low', 'medium', 'high'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_sleep_hours_check
    check (sleep_hours is null or (sleep_hours >= 0 and sleep_hours <= 24));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_water_glasses_check
    check (water_glasses is null or (water_glasses >= 0 and water_glasses <= 40));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_weight_kg_check
    check (weight_kg is null or (weight_kg >= 20 and weight_kg <= 400));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.cycle_day_logs
    add constraint cycle_day_logs_bbt_celsius_check
    check (bbt_celsius is null or (bbt_celsius >= 34 and bbt_celsius <= 42));
exception when duplicate_object then null; end $$;
