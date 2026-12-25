/**
 * Daily "How are you feeling today?" check-in card with AI expectation analysis.
 * CLINICAL REVIEW REQUIRED — educational guidance only, not medical advice.
 */

import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { format } from 'date-fns';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { ENERGY_SCALE, MOOD_SCALE } from '@/content/cycle/mood';
import { CYCLE_SYMPTOMS } from '@/content/cycle/symptoms';
import {
  analyseDailyFeeling,
  saveDayLog,
  type DayLogWithSymptoms,
  type FeelingInsightResponse,
} from '@/features/cycle/api';
import { useCycleUserId, useInvalidateCycle } from '@/features/cycle/hooks';
import { keyToDisplayDate } from '@/lib/cycle/dates';

const BURGUNDY = '#8A1538';
const QUICK_SYMPTOMS = CYCLE_SYMPTOMS.filter((s) => s.pms).slice(0, 6);

type Props = {
  today: string;
  phaseName: string | null;
  cycleDay: number | null;
  isLate: boolean;
  daysLate: number | null;
  existingLog: DayLogWithSymptoms | null;
  showHeader?: boolean;
};

export function FeelingCheckInCard({
  today,
  phaseName,
  cycleDay,
  isLate,
  daysLate,
  existingLog,
  showHeader = true,
}: Props) {
  const userId = useCycleUserId();
  const invalidate = useInvalidateCycle();

  const [mood, setMood] = useState<number | null>(existingLog?.mood ?? null);
  const [energy, setEnergy] = useState<number | null>(existingLog?.energy ?? null);
  const [selectedCodes, setSelectedCodes] = useState<string[]>(
    () => existingLog?.symptoms.map((s) => s.symptom_code) ?? []
  );
  const [notes, setNotes] = useState(existingLog?.notes ?? '');
  const [loading, setLoading] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<FeelingInsightResponse | null>(null);

  useEffect(() => {
    if (!existingLog) return;
    setMood(existingLog.mood ?? null);
    setEnergy(existingLog.energy ?? null);
    setSelectedCodes(existingLog.symptoms.map((s) => s.symptom_code));
    setNotes(existingLog.notes ?? '');
  }, [existingLog?.id, existingLog?.updated_at]);

  const toggleSymptom = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const canSubmit = mood !== null || energy !== null || selectedCodes.length > 0 || notes.trim().length > 0;

  const handleAnalyse = async () => {
    if (!userId || !canSubmit || loading) return;
    setLoading(true);
    setError(null);
    setSavedNotice(false);

    const symptomDefs = selectedCodes
      .map((code) => CYCLE_SYMPTOMS.find((s) => s.code === code))
      .filter((s): s is NonNullable<typeof s> => !!s);

    try {
      await saveDayLog({
        userId,
        date: today,
        flow: existingLog?.flow ?? null,
        painLevel: existingLog?.pain_level ?? null,
        mood,
        energy,
        notes: notes.trim() || null,
        symptoms: symptomDefs.map((s) => ({
          code: s.code,
          category: s.category,
          severity: 2,
        })),
      });
      await invalidate();
      setSavedNotice(true);

      const insight = await analyseDailyFeeling({
        date: today,
        mood,
        moodLabel: mood ? MOOD_SCALE[mood - 1] ?? null : null,
        energy,
        energyLabel: energy ? ENERGY_SCALE[energy - 1] ?? null : null,
        symptoms: symptomDefs.map((s) => s.label),
        notes: notes.trim() || null,
        phase: phaseName,
        cycleDay,
        isLate,
        daysLate,
      });
      setAiResult(insight);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Your check-in was saved, but AI analysis is unavailable right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const dateLabel = format(keyToDisplayDate(today), 'EEE, d MMM');

  return (
    <View style={styles.card}>
      {showHeader ? (
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <SymbolView
            name={{ ios: 'heart.text.square.fill', android: 'favorite' as never, web: 'favorite' as never }}
            tintColor={BURGUNDY}
            size={20}
          />
        </View>
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>How are you feeling today?</Text>
            <View style={styles.datePill}>
              <Text style={styles.dateText}>{dateLabel}</Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            Log your mood, energy or symptoms for personalised AI expectations.
          </Text>
        </View>
      </View>
      ) : null}

      {/* Mood */}
      <View style={styles.section}>
        <Text style={styles.label}>Mood</Text>
        <View style={styles.chipRow}>
          {MOOD_SCALE.map((label, idx) => {
            const value = idx + 1;
            const active = mood === value;
            return (
              <Pressable
                key={label}
                onPress={() => setMood(active ? null : value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Energy */}
      <View style={styles.section}>
        <Text style={styles.label}>Energy</Text>
        <View style={styles.chipRow}>
          {ENERGY_SCALE.map((label, idx) => {
            const value = idx + 1;
            const active = energy === value;
            return (
              <Pressable
                key={label}
                onPress={() => setEnergy(active ? null : value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Quick symptoms */}
      <View style={styles.section}>
        <Text style={styles.label}>Symptoms (optional)</Text>
        <View style={styles.chipRow}>
          {QUICK_SYMPTOMS.map((item) => {
            const active = selectedCodes.includes(item.code);
            return (
              <Pressable
                key={item.code}
                onPress={() => toggleSymptom(item.code)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Note */}
      <View style={styles.section}>
        <Text style={styles.label}>Note (optional)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g. Mild cramps this morning, slept late..."
          placeholderTextColor={C.faint}
          multiline
          maxLength={400}
          style={styles.input}
        />
      </View>

      {/* Submit */}
      <Pressable
        onPress={() => void handleAnalyse()}
        disabled={!canSubmit || loading}
        accessibilityRole="button"
        accessibilityLabel="Save check-in"
        style={({ pressed }) => [
          styles.submitBtn,
          (!canSubmit || loading) && styles.submitDisabled,
          pressed && canSubmit && !loading && styles.pressed,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={C.white} />
        ) : (
          <SymbolView
            name={{ ios: 'checkmark', android: 'check' as never, web: 'check' as never }}
            tintColor={C.white}
            size={16}
          />
        )}
        <Text style={styles.submitText}>
          {loading ? 'Saving…' : 'Save'}
        </Text>
      </Pressable>

      {savedNotice && !aiResult && !loading ? (
        <Text style={styles.savedText}>Check-in saved for {dateLabel}.</Text>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* AI Result */}
      {aiResult ? (
        <View style={styles.resultBox}>
          <View style={styles.resultHeader}>
            <SymbolView
              name={{ ios: 'sparkles', android: 'auto_awesome' as never, web: 'auto_awesome' as never }}
              tintColor={BURGUNDY}
              size={15}
            />
            <Text style={styles.resultTitle}>What to expect · {dateLabel}</Text>
          </View>
          <Text style={styles.resultSummary}>{aiResult.summary}</Text>

          {aiResult.whatToExpect.length > 0 ? (
            <View style={styles.resultSection}>
              <Text style={styles.resultLabel}>What to expect</Text>
              {aiResult.whatToExpect.map((item) => (
                <View key={item} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.bulletText}>{item}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {aiResult.tips.length > 0 ? (
            <View style={styles.resultSection}>
              <Text style={styles.resultLabel}>Tips for today</Text>
              {aiResult.tips.map((tip) => (
                <View key={tip} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.bulletText}>{tip}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {aiResult.seekCareNote ? (
            <View style={styles.careNote}>
              <Text style={styles.careNoteText}>{aiResult.seekCareNote}</Text>
            </View>
          ) : null}

          <Text style={styles.disclaimer}>{aiResult.disclaimer}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 14,
    shadowColor: '#5E174E',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: C.ink },
  datePill: {
    backgroundColor: '#FBF7F8',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  dateText: { fontSize: 11, lineHeight: 14, fontWeight: '700', color: C.muted },
  subtitle: { fontSize: 12, lineHeight: 17, color: C.muted, marginTop: 2 },
  section: { gap: 6 },
  label: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: C.muted,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FBF7F8',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  chipActive: {
    borderColor: BURGUNDY,
    backgroundColor: BURGUNDY,
  },
  chipText: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: C.ink },
  chipTextActive: { color: C.white },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FBF7F8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 56,
    fontSize: 13,
    lineHeight: 18,
    color: C.ink,
    textAlignVertical: 'top',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BURGUNDY,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  submitDisabled: { opacity: 0.45 },
  submitText: { fontSize: 14, lineHeight: 18, fontWeight: '700', color: C.white },
  savedText: { fontSize: 12, lineHeight: 16, color: C.success, fontWeight: '600' },
  errorText: { fontSize: 12, lineHeight: 16, color: C.danger },
  resultBox: {
    backgroundColor: C.plumSoft,
    borderRadius: 14,
    borderLeftWidth: 3,
    borderLeftColor: BURGUNDY,
    padding: 14,
    gap: 10,
  },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resultTitle: { fontSize: 13, lineHeight: 17, fontWeight: '800', color: BURGUNDY },
  resultSummary: { fontSize: 13, lineHeight: 19, color: C.ink },
  resultSection: { gap: 5 },
  resultLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: C.muted,
  },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: BURGUNDY,
    marginTop: 7,
  },
  bulletText: { flex: 1, fontSize: 13, lineHeight: 18, color: C.ink },
  careNote: {
    backgroundColor: C.warningSoft,
    borderRadius: 10,
    padding: 10,
  },
  careNoteText: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: C.warning },
  disclaimer: { fontSize: 11, lineHeight: 15, color: C.muted },
});
