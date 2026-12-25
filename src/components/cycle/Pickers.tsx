import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { PHASE_META } from '@/content/cycle/phases';
import type { CycleSymptomDef } from '@/content/cycle/symptoms';
import type { CyclePhase } from '@/lib/cycle/engine';
import type { FlowIntensity } from '@/types/database';

export function PhaseBadge({ phase, late }: { phase: CyclePhase | null; late?: boolean }) {
  const meta = phase ? PHASE_META[phase] : null;
  const label = late ? 'Period late (estimate)' : meta ? meta.name : 'Not enough data';
  const color = late ? C.warning : meta?.color ?? C.muted;
  return (
    <View style={[styles.badge, { borderColor: color }]} accessibilityLabel={`Estimated phase: ${label}`}>
      <View style={[styles.badgeDot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

const FLOWS: { value: FlowIntensity; label: string; drops: number }[] = [
  { value: 'none', label: 'None', drops: 0 },
  { value: 'spotting', label: 'Spotting', drops: 1 },
  { value: 'light', label: 'Light', drops: 2 },
  { value: 'moderate', label: 'Moderate', drops: 3 },
  { value: 'heavy', label: 'Heavy', drops: 4 },
];

export function FlowPicker({
  value,
  onChange,
}: {
  value: FlowIntensity | null;
  onChange: (next: FlowIntensity | null) => void;
}) {
  return (
    <View style={styles.flowRow} accessibilityRole="radiogroup">
      {FLOWS.map((f) => {
        const on = value === f.value;
        return (
          <Pressable
            key={f.value}
            onPress={() => onChange(on ? null : f.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Flow ${f.label}`}
            style={({ pressed }) => [styles.flow, on && styles.flowOn, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.drops}>
              {f.drops === 0 ? (
                <View style={[styles.drop, styles.dropEmpty]} />
              ) : (
                Array.from({ length: f.drops }).map((_, i) => (
                  <View key={i} style={[styles.drop, { backgroundColor: on ? C.white : C.period }]} />
                ))
              )}
            </View>
            <Text style={[styles.flowLabel, on && { color: C.white }]}>{f.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const SEVERITY_LABEL = ['', 'Mild', 'Moderate', 'Severe'];

/** Tap to cycle severity: off → mild → moderate → severe → off. */
export function SymptomPicker({
  symptoms,
  value,
  onChange,
}: {
  symptoms: CycleSymptomDef[];
  value: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
}) {
  return (
    <View style={styles.wrap}>
      {symptoms.map((s) => {
        const sev = value[s.code] ?? 0;
        const on = sev > 0;
        return (
          <Pressable
            key={s.code}
            onPress={() => {
              const next = { ...value };
              const n = (sev + 1) % 4;
              if (n === 0) delete next[s.code];
              else next[s.code] = n;
              onChange(next);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${s.label}${on ? `, ${SEVERITY_LABEL[sev]}` : ''}`}
            accessibilityHint="Tap to change severity"
            style={({ pressed }) => [
              styles.symptom,
              on && { backgroundColor: sev === 3 ? C.burgundy : sev === 2 ? C.plum : C.plumSoft, borderColor: C.plum },
              s.redFlag && !on && { borderColor: C.dangerSoft },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={[styles.symptomText, on && sev >= 2 && { color: C.white }]}>
              {s.label}
              {on ? ` · ${SEVERITY_LABEL[sev]}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ScalePicker({
  label,
  value,
  onChange,
  min,
  max,
  lowLabel,
  highLabel,
}: {
  label: string;
  value: number | null;
  onChange: (next: number | null) => void;
  min: number;
  max: number;
  lowLabel: string;
  highLabel: string;
}) {
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.scaleLabel}>{label}</Text>
      <View style={styles.scaleRow}>
        {values.map((v) => {
          const on = value === v;
          return (
            <Pressable
              key={v}
              onPress={() => onChange(on ? null : v)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${label} ${v}`}
              style={[styles.scaleItem, on && styles.scaleOn]}
            >
              <Text style={[styles.scaleText, on && { color: C.white }]}>{v}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.scaleEnds}>
        <Text style={styles.scaleEnd}>{lowLabel}</Text>
        <Text style={styles.scaleEnd}>{highLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: C.white,
  },
  badgeDot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { fontSize: 13, fontWeight: '700' },
  flowRow: { flexDirection: 'row', gap: 6 },
  flow: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  flowOn: { backgroundColor: C.period, borderColor: C.period },
  drops: { flexDirection: 'row', gap: 2, height: 10, alignItems: 'center' },
  drop: { width: 6, height: 9, borderRadius: 3 },
  dropEmpty: { borderWidth: 1, borderColor: C.faint },
  flowLabel: { fontSize: 11, fontWeight: '600', color: C.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  symptom: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  symptomText: { fontSize: 13, color: C.ink, fontWeight: '500' },
  scaleLabel: { fontSize: 14, fontWeight: '600', color: C.ink },
  scaleRow: { flexDirection: 'row', gap: 4 },
  scaleItem: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleOn: { backgroundColor: C.plum, borderColor: C.plum },
  scaleText: { fontSize: 13, fontWeight: '600', color: C.ink },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleEnd: { fontSize: 11, color: C.muted },
});
