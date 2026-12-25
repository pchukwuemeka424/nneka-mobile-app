export const MOOD_LABELS: Record<number, string> = {
  5: 'Great',
  4: 'Good',
  3: 'Okay',
  2: 'Tired',
  1: 'Unwell',
};

export const ENERGY_LABELS: Record<number, string> = {
  1: 'Drained',
  2: 'Tired',
  3: 'Steady',
  4: 'Good',
  5: 'Energised',
};

export function moodLabel(value: number | null | undefined): string {
  return value != null ? (MOOD_LABELS[value] ?? `${value}/5`) : '—';
}

export function energyLabel(value: number | null | undefined): string {
  return value != null ? (ENERGY_LABELS[value] ?? `${value}/5`) : '—';
}
