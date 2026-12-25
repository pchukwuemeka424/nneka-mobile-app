/**
 * Options for the quick daily log (Flo-style categories).
 * Labels are descriptive only — no clinical interpretation here.
 */

import type { SFSymbol } from 'expo-symbols';

import type {
  DischargeType,
  FlowIntensity,
  OvulationTestResult,
  PregnancyTestResult,
  SexDrive,
} from '@/types/database';

export type LogOption<T extends string> = {
  value: T;
  label: string;
  /** SF Symbol / Material icon pair. */
  ios: SFSymbol;
  android: string;
};

export const FLOW_OPTIONS: LogOption<FlowIntensity>[] = [
  { value: 'none', label: 'No bleeding', ios: 'circle.slash', android: 'block' },
  { value: 'spotting', label: 'Spotting', ios: 'drop', android: 'opacity' },
  { value: 'light', label: 'Light', ios: 'drop.fill', android: 'water_drop' },
  { value: 'moderate', label: 'Medium', ios: 'drop.fill', android: 'water_drop' },
  { value: 'heavy', label: 'Heavy', ios: 'drop.triangle.fill', android: 'water_drop' },
];

export const DISCHARGE_OPTIONS: LogOption<DischargeType>[] = [
  { value: 'none', label: 'No discharge', ios: 'circle.slash', android: 'block' },
  { value: 'sticky', label: 'Sticky', ios: 'circle.grid.2x2', android: 'grain' },
  { value: 'creamy', label: 'Creamy', ios: 'cloud', android: 'cloud' },
  { value: 'watery', label: 'Watery', ios: 'drop', android: 'opacity' },
  { value: 'egg_white', label: 'Egg white', ios: 'sparkles', android: 'auto_awesome' },
  { value: 'spotting', label: 'Spotting', ios: 'drop.halffull', android: 'invert_colors' },
  { value: 'unusual', label: 'Unusual', ios: 'exclamationmark.circle', android: 'error_outline' },
];

export const PREGNANCY_TEST_OPTIONS: LogOption<PregnancyTestResult>[] = [
  { value: 'not_taken', label: 'Didn’t take', ios: 'minus.circle', android: 'remove_circle_outline' },
  { value: 'negative', label: 'Negative', ios: 'minus', android: 'remove' },
  { value: 'faint_line', label: 'Faint line', ios: 'line.diagonal', android: 'horizontal_rule' },
  { value: 'positive', label: 'Positive', ios: 'plus', android: 'add' },
];

export const OVULATION_TEST_OPTIONS: LogOption<OvulationTestResult>[] = [
  { value: 'not_taken', label: 'Didn’t take', ios: 'minus.circle', android: 'remove_circle_outline' },
  { value: 'negative', label: 'Negative', ios: 'minus', android: 'remove' },
  { value: 'positive', label: 'Positive (LH surge)', ios: 'plus', android: 'add' },
];

export const SEX_DRIVE_OPTIONS: LogOption<SexDrive>[] = [
  { value: 'low', label: 'Low', ios: 'heart', android: 'favorite_border' },
  { value: 'medium', label: 'Medium', ios: 'heart.circle', android: 'favorite' },
  { value: 'high', label: 'High', ios: 'heart.fill', android: 'favorite' },
];

export const MOOD_OPTIONS: LogOption<string>[] = [
  { value: '1', label: 'Very low', ios: 'cloud.rain', android: 'sentiment_very_dissatisfied' },
  { value: '2', label: 'Low', ios: 'cloud', android: 'sentiment_dissatisfied' },
  { value: '3', label: 'Okay', ios: 'face.smiling', android: 'sentiment_neutral' },
  { value: '4', label: 'Good', ios: 'sun.min', android: 'sentiment_satisfied' },
  { value: '5', label: 'Great', ios: 'sun.max', android: 'sentiment_very_satisfied' },
];

export const ENERGY_OPTIONS: LogOption<string>[] = [
  { value: '1', label: 'Exhausted', ios: 'battery.0percent', android: 'battery_0_bar' },
  { value: '2', label: 'Tired', ios: 'battery.25percent', android: 'battery_2_bar' },
  { value: '3', label: 'Steady', ios: 'battery.50percent', android: 'battery_4_bar' },
  { value: '4', label: 'Energised', ios: 'battery.75percent', android: 'battery_5_bar' },
  { value: '5', label: 'Full of energy', ios: 'battery.100percent', android: 'battery_full' },
];

export const PAIN_OPTIONS: LogOption<string>[] = [
  { value: '0', label: 'No pain', ios: 'checkmark.circle', android: 'check_circle' },
  { value: '3', label: 'Mild', ios: 'bolt', android: 'bolt' },
  { value: '6', label: 'Moderate', ios: 'bolt.fill', android: 'flash_on' },
  { value: '9', label: 'Severe', ios: 'bolt.trianglebadge.exclamationmark', android: 'warning' },
];

export function optionLabel<T extends string>(options: LogOption<T>[], value: T | null | undefined) {
  return options.find((o) => o.value === value)?.label ?? null;
}

/** Nearest pain bucket for a stored 0–10 value. */
export function painBucket(level: number | null): string | null {
  if (level == null) return null;
  if (level === 0) return '0';
  if (level <= 4) return '3';
  if (level <= 7) return '6';
  return '9';
}
