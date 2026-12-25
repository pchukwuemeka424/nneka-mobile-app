-- Seed sample hospital + illustrative week content (NOT clinically signed off)

insert into public.hospitals (name, city, state, phone, connection_code)
values
  ('Nneka Demo Teaching Hospital', 'Lagos', 'Lagos', '+2348000000000', 'NNEKA-DEMO'),
  ('Abuja Maternal Care Centre', 'Abuja', 'FCT', '+2348000000001', 'ABJ-MATERNAL')
on conflict (connection_code) do nothing;

insert into public.pregnancy_week_content (
  week_number,
  baby_development,
  mother_changes,
  what_to_expect,
  guidance,
  nutrition,
  antenatal_care,
  warning_signs,
  preparation,
  clinically_reviewed,
  references_json
)
select
  week_number,
  'Educational placeholder for week ' || week_number || '. Replace after clinical review.',
  'Maternal changes vary. Discuss personal symptoms with your clinician.',
  'Common experiences differ widely. Track what is new for you.',
  'Educational guidance only — not a substitute for professional care.',
  'Eat varied local foods with iron, protein, fruits, vegetables, and clean water. Avoid alcohol.',
  'Follow the antenatal schedule recommended by your hospital or midwife.',
  'Heavy bleeding, fits, severe breathing difficulty, severe headache with vision changes, or reduced fetal movements need urgent care.',
  'Keep hospital contacts, transport plans, and emergency contacts updated.',
  false,
  '[{"note":"Replace with reviewed clinical references before publication"}]'::jsonb
from generate_series(1, 42) as week_number
on conflict (week_number) do nothing;
