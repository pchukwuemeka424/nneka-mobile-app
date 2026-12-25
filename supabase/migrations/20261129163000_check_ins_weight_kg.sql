-- Self-reported weight for pregnancy check-ins (educational tracking only).
alter table public.check_ins
  add column if not exists weight_kg numeric(5,1)
  check (weight_kg is null or (weight_kg >= 30 and weight_kg <= 200));

comment on column public.check_ins.weight_kg is
  'Self-reported maternal weight in kilograms; educational tracking only.';
