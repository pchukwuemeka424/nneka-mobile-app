/** Pure helpers for Baby Care growth and feeding logs. */

export type GrowthPoint = {
  date: string;
  weightKg: number | null;
  lengthCm: number | null;
  headCm: number | null;
};

export type GrowthMetric = 'weightKg' | 'lengthCm' | 'headCm';

/** Merges birth measurements with logged measurements, oldest first. */
export function growthSeries(
  birth: { date: string; weightKg: number | null; lengthCm: number | null } | null,
  logs: { measured_on: string; weight_kg: number | null; length_cm: number | null; head_cm: number | null }[]
): GrowthPoint[] {
  const points: GrowthPoint[] = logs.map((l) => ({
    date: l.measured_on,
    weightKg: l.weight_kg == null ? null : Number(l.weight_kg),
    lengthCm: l.length_cm == null ? null : Number(l.length_cm),
    headCm: l.head_cm == null ? null : Number(l.head_cm),
  }));
  if (birth && (birth.weightKg != null || birth.lengthCm != null)) {
    points.push({ date: birth.date, weightKg: birth.weightKg, lengthCm: birth.lengthCm, headCm: null });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

/** Latest value of a metric and its change since the previous reading. */
export function latestWithChange(
  series: GrowthPoint[],
  metric: GrowthMetric
): { value: number; date: string; change: number | null } | null {
  const withValue = series.filter((p) => p[metric] != null);
  const last = withValue[withValue.length - 1];
  if (!last) return null;
  const prev = withValue[withValue.length - 2];
  const value = last[metric] as number;
  return {
    value,
    date: last.date,
    change: prev ? Math.round((value - (prev[metric] as number)) * 100) / 100 : null,
  };
}

export type ChartMetric = GrowthMetric | 'bmi';

/** Body-mass index (kg/m²) when the reading has both weight and length, to 1 decimal. */
export function bmiOf(p: GrowthPoint): number | null {
  if (p.weightKg == null || p.lengthCm == null || p.lengthCm <= 0) return null;
  const m = p.lengthCm / 100;
  return Math.round((p.weightKg / (m * m)) * 10) / 10;
}

export function metricValue(p: GrowthPoint, metric: ChartMetric): number | null {
  return metric === 'bmi' ? bmiOf(p) : p[metric];
}

export function feedsInLast24h<T extends { fed_at: string }>(logs: T[], now = new Date()): T[] {
  const since = now.getTime() - 24 * 60 * 60 * 1000;
  return logs.filter((l) => new Date(l.fed_at).getTime() >= since);
}

/** e.g. "Just now", "45 min ago", "2 h 10 min ago". */
export function timeSince(iso: string, now = new Date()): string {
  const mins = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} days ago`;
  const rest = mins % 60;
  return rest ? `${hours} h ${rest} min ago` : `${hours} h ago`;
}

/** Parses an optional positive decimal input. Returns undefined when invalid. */
export function parseMeasurement(raw: string, min: number, max: number): number | null | undefined {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (Number.isNaN(n) || n < min || n > max) return undefined;
  return n;
}
