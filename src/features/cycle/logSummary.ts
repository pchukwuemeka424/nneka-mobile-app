import type { SFSymbol } from 'expo-symbols';

import {
  DISCHARGE_OPTIONS,
  ENERGY_OPTIONS,
  FLOW_OPTIONS,
  MOOD_OPTIONS,
  OVULATION_TEST_OPTIONS,
  PAIN_OPTIONS,
  PREGNANCY_TEST_OPTIONS,
  SEX_DRIVE_OPTIONS,
  optionLabel,
  painBucket,
} from '@/content/cycle/logOptions';
import { symptomLabel } from '@/content/cycle/symptoms';

import type { DayLogWithSymptoms } from './api';

export type LogSummaryItem = { key: string; label: string; value: string; ios: SFSymbol; android: string };

/** Short, human-readable tiles for what was logged on one day. */
export function logSummaryItems(log: DayLogWithSymptoms | null | undefined): LogSummaryItem[] {
  if (!log) return [];
  const items: LogSummaryItem[] = [];
  const push = (key: string, label: string, value: string | null, ios: SFSymbol, android: string) => {
    if (value) items.push({ key, label, value, ios, android });
  };
  push('flow', 'Flow', optionLabel(FLOW_OPTIONS, log.flow), 'drop.fill', 'water_drop');
  push('pain', 'Pain', optionLabel(PAIN_OPTIONS, painBucket(log.pain_level)), 'bolt.fill', 'bolt');
  push('mood', 'Mood', optionLabel(MOOD_OPTIONS, log.mood?.toString()), 'face.smiling', 'mood');
  push('energy', 'Energy', optionLabel(ENERGY_OPTIONS, log.energy?.toString()), 'battery.75percent', 'battery_5_bar');
  if (log.symptoms.length) {
    const names = log.symptoms.map((s) => symptomLabel(s.symptom_code));
    push(
      'symptoms',
      'Symptoms',
      names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', '),
      'heart.text.square',
      'monitor_heart'
    );
  }
  push('discharge', 'Discharge', optionLabel(DISCHARGE_OPTIONS, log.discharge), 'drop.halffull', 'invert_colors');
  push('sex_drive', 'Sex drive', optionLabel(SEX_DRIVE_OPTIONS, log.sex_drive), 'heart', 'favorite');
  if (log.pregnancy_test && log.pregnancy_test !== 'not_taken') {
    push('pregnancy_test', 'Pregnancy test', optionLabel(PREGNANCY_TEST_OPTIONS, log.pregnancy_test), 'cross.vial', 'science');
  }
  if (log.ovulation_test && log.ovulation_test !== 'not_taken') {
    push('ovulation_test', 'Ovulation test', optionLabel(OVULATION_TEST_OPTIONS, log.ovulation_test), 'cross.vial', 'science');
  }
  push('sleep', 'Sleep', log.sleep_hours != null ? `${log.sleep_hours} h` : null, 'bed.double', 'bedtime');
  push('water', 'Water', log.water_glasses != null ? `${log.water_glasses} glasses` : null, 'waterbottle', 'local_drink');
  push('weight', 'Weight', log.weight_kg != null ? `${log.weight_kg} kg` : null, 'scalemass', 'monitor_weight');
  push('bbt', 'Temperature', log.bbt_celsius != null ? `${log.bbt_celsius} °C` : null, 'thermometer.medium', 'thermostat');
  return items;
}
