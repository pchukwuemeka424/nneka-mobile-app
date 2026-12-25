/**
 * Log, correct or remove a period. Corrections keep a revision history and
 * every change recalculates predictions.
 */

import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format } from 'date-fns';

import { Body, CycleHeader, Disclaimer, ErrorText, Panel, cycleStyles } from '@/components/cycle/CycleUI';
import { appAlert, Button, DateField, HeroBanner, LoadingState, Screen, Text, TextInput } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { deletePeriodLog, startPeriod, updatePeriodLog } from '@/features/cycle/api';
import { useCycleSnapshot, useCycleUserId, useInvalidateCycle } from '@/features/cycle/hooks';
import { diffDays, isDateKey, keyToDisplayDate } from '@/lib/cycle/dates';

export default function LogPeriodScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; start?: string }>();
  const userId = useCycleUserId();
  const invalidate = useInvalidateCycle();
  const { data: s } = useCycleSnapshot();

  const editing = useMemo(
    () => (params.id ? s?.periods.find((p) => p.id === params.id) ?? null : null),
    [params.id, s?.periods]
  );
  const ending = !params.id && !params.start && !!s?.periodInProgress && !!s.latestPeriod;

  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'start' | 'end'>('start');
  const [initialised, setInitialised] = useState(false);

  useEffect(() => {
    if (!s || initialised) return;
    if (editing) {
      setStart(editing.start_date);
      setEnd(editing.end_date ?? '');
      setNotes(editing.notes ?? '');
    } else if (ending) {
      setMode('end');
      setStart(s.latestPeriod!.start_date);
      setEnd(s.today);
    } else {
      setStart(params.start && isDateKey(params.start) ? params.start : s.today);
    }
    setInitialised(true);
  }, [editing, ending, initialised, params.start, s]);

  if (!s || !initialised) {
    return (
      <Screen>
        <CycleHeader title="Log period" />
        <LoadingState />
      </Screen>
    );
  }

  const validate = (): string | null => {
    if (!isDateKey(start)) return 'Choose the day your period started.';
    if (start > s.today) return 'A period start cannot be in the future.';
    if (end) {
      if (!isDateKey(end)) return 'Choose a valid end date.';
      if (end < start) return 'The end date must be on or after the start date.';
      if (end > s.today) return 'The end date cannot be in the future.';
      if (diffDays(start, end) > 20) return 'That is over 21 days of bleeding. Please check the dates — and if you really are bleeding this long, please speak to a doctor.';
    }
    return null;
  };

  const save = async () => {
    if (!userId) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    const nearby = s.periods.find(
      (p) => p.id !== editing?.id && Math.abs(diffDays(p.start_date, start)) < 10 && p.start_date !== start
    );
    if (nearby && mode === 'start') {
      const proceed = await new Promise<boolean>((resolve) =>
        appAlert(
          'Is this the same period?',
          `You already logged a period starting ${format(keyToDisplayDate(nearby.start_date), 'd MMM')}. Logging another start within 10 days usually means a correction is needed.`,
          [
            { text: 'Correct that entry', onPress: () => resolve(false) },
            { text: 'Log as new period', onPress: () => resolve(true) },
          ]
        )
      );
      if (!proceed) {
        router.replace(`/cycle/log-period?id=${nearby.id}`);
        return;
      }
    }

    setSaving(true);
    setError(null);
    const before = s.prediction?.nextPeriodStart ?? null;
    try {
      if (editing) {
        await updatePeriodLog(editing.id, { startDate: start, endDate: end || null, notes: notes.trim() || null });
      } else if (mode === 'end' && s.latestPeriod) {
        await updatePeriodLog(s.latestPeriod.id, { endDate: end || null });
      } else {
        await startPeriod({ userId, startDate: start, endDate: end || null, notes: notes.trim() || null });
      }
      await invalidate();

      let message = editing ? 'Your correction is saved and predictions are updated.' : 'Saved. Predictions are updated.';
      if (!editing && mode === 'start' && before && start > (s.latestPeriod?.start_date ?? '')) {
        const delta = diffDays(before, start);
        if (delta < -1) {
          message = `Your period came ${-delta} days earlier than estimated. One early period does not change your usual pattern — predictions adjust gradually.`;
        } else if (delta > 1) {
          message = `Your period came ${delta} days later than estimated. One late period does not change your usual pattern — predictions adjust gradually.`;
        }
      }
      appAlert('Period saved', message, [{ text: 'OK', onPress: () => router.back() }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!editing) return;
    appAlert(
      'Remove this period?',
      'It will be removed from your calendar and predictions. A record of the change is kept in your history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              await deletePeriodLog(editing.id);
              await invalidate();
              router.back();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Could not remove.');
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  const title = editing ? 'Correct period dates' : mode === 'end' ? 'Log period end' : 'Log period start';

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title={title} />
      <HeroBanner
        tone="blush"
        eyebrow="Recorded dates"
        title="Real dates beat estimates"
        subtitle="What you record here replaces the estimate on your calendar and sharpens future predictions."
        icon={{ ios: 'drop.fill', android: 'water_drop' }}
      />
      <ErrorText message={error} />

      {mode === 'end' && !editing ? (
        <Panel>
          <Text style={styles.label}>
            Period started {format(keyToDisplayDate(start), 'EEEE d MMMM')}
          </Text>
          <Text style={styles.label}>When did it end?</Text>
          <DateField value={end} onChange={setEnd} maximumDate={new Date()} accessibilityLabel="Period end date" />
          <Button title="Save end date" loading={saving} onPress={() => void save()} />
          <Button
            title="Actually, a new period started"
            variant="ghost"
            onPress={() => {
              setMode('start');
              setStart(s.today);
              setEnd('');
            }}
          />
        </Panel>
      ) : (
        <Panel>
          <Text style={styles.label}>First day of bleeding</Text>
          <DateField value={start} onChange={setStart} maximumDate={new Date()} accessibilityLabel="Period start date" />
          <Text style={styles.label}>Last day of bleeding (optional)</Text>
          <DateField
            value={end}
            onChange={setEnd}
            placeholder="Not finished yet"
            maximumDate={new Date()}
            accessibilityLabel="Period end date"
          />
          {end ? <Button title="Clear end date" variant="ghost" onPress={() => setEnd('')} /> : null}
          <TextInput label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Anything you noticed" multiline />
          <View style={styles.row}>
            <Button title="Save" loading={saving} onPress={() => void save()} style={styles.flex} />
          </View>
          {editing ? <Button title="Remove this period" variant="danger" onPress={remove} /> : null}
        </Panel>
      )}

      <Body>
        Tip: to log flow, pain and symptoms for each day, use the daily log from the calendar.
      </Body>
      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  label: { fontSize: 14, fontWeight: '600', color: C.ink },
});
