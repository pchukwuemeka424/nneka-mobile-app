/**
 * Mood diary: daily mood, energy, feelings and a private note, with
 * phase-based patterns from the user's own logs. Signposts support when
 * low mood is logged often. Never diagnoses.
 */

import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

import {
  Body,
  Chip,
  CycleHeader,
  Disclaimer,
  ErrorText,
  Panel,
  SectionTitle,
  SuccessText,
  cycleStyles,
} from '@/components/cycle/CycleUI';
import { ScalePicker } from '@/components/cycle/Pickers';
import { SafetyActions } from '@/components/cycle/SafetyBanner';
import { Badge, Button, HeroBanner, LoadingState, Screen, Text, TextInput } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { PHASE_META } from '@/content/cycle/phases';
import { ENERGY_SCALE, LOW_MOOD_SUPPORT, MOOD_SCALE, MOOD_TAGS, moodTagLabel } from '@/content/cycle/mood';
import { listDayLogs, saveMoodEntry } from '@/features/cycle/api';
import { cycleKeys, useCycleMutation, useCycleSnapshot, useCycleUserId } from '@/features/cycle/hooks';
import { periodRecordsFrom } from '@/features/cycle/snapshot';
import { addDaysKey, keyToDisplayDate } from '@/lib/cycle/dates';
import { moodByPhase, moodPatternNote, recentLowMoodDays } from '@/lib/cycle/mood';
import { t } from '@/lib/i18n/messages';
import { regionActions } from '@/lib/cycle/safety';

export default function MoodDiaryScreen() {
  const router = useRouter();
  const userId = useCycleUserId();
  const { data: s } = useCycleSnapshot();
  const today = s?.today;

  const logsQuery = useQuery({
    queryKey: cycleKeys.scoped(userId ?? 'anon', 'mood', today),
    queryFn: () => listDayLogs(userId!, addDaysKey(today!, -180), today!),
    enabled: !!userId && !!today,
  });

  const todayLog = logsQuery.data?.find((l) => l.log_date === today) ?? null;
  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (!todayLog) return;
    setMood(todayLog.mood);
    setEnergy(todayLog.energy);
    setTags(todayLog.mood_tags ?? []);
    setNote(todayLog.mood_note ?? '');
  }, [todayLog]);

  const save = useCycleMutation(saveMoodEntry);

  const insights = useMemo(() => {
    if (!s || !logsQuery.data) return null;
    const byPhase = moodByPhase(logsQuery.data, periodRecordsFrom(s.periods), s.prediction);
    return {
      byPhase,
      note: moodPatternNote(byPhase),
      lowDays: recentLowMoodDays(logsQuery.data, s.today),
    };
  }, [s, logsQuery.data]);

  if (!s || !userId || logsQuery.isLoading) {
    return (
      <Screen>
        <CycleHeader title="Mood diary" />
        <LoadingState />
      </Screen>
    );
  }

  const toggleTag = (code: string) =>
    setTags((t) => (t.includes(code) ? t.filter((x) => x !== code) : t.length >= 12 ? t : [...t, code]));

  const onSave = () => {
    setSaved(null);
    save.mutate(
      { userId, date: s.today, mood, energy, moodTags: tags, moodNote: note },
      {
        onSuccess: () => {
          setSaved('Saved to your mood diary.');
          void logsQuery.refetch();
        },
      }
    );
  };

  const recent = (logsQuery.data ?? [])
    .filter((l) => l.mood != null || (l.mood_tags?.length ?? 0) > 0 || l.mood_note)
    .slice(0, 14);

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title={t(s.prefs?.preferred_language, 'cycle.moodDiary')} />
      <HeroBanner
        eyebrow={format(keyToDisplayDate(s.today), 'EEEE, d MMMM')}
        title="How is your mood today?"
        subtitle="Notice how you feel across your cycle. Patterns appear as you log."
        icon={{ ios: 'face.smiling', android: 'mood' }}
      >
        <Badge onDark label={`${recent.length} recent entr${recent.length === 1 ? 'y' : 'ies'}`} />
      </HeroBanner>

      <SectionTitle>{`Today · ${format(keyToDisplayDate(s.today), 'EEE d MMM')}`}</SectionTitle>
      <Panel>
        <ScalePicker label="Mood" value={mood} onChange={setMood} min={1} max={5} lowLabel={MOOD_SCALE[0]} highLabel={MOOD_SCALE[4]} />
        <ScalePicker label="Energy" value={energy} onChange={setEnergy} min={1} max={5} lowLabel={ENERGY_SCALE[0]} highLabel={ENERGY_SCALE[4]} />
        <Text style={cycleStyles.label}>How are you feeling?</Text>
        <View style={cycleStyles.wrap}>
          {MOOD_TAGS.map((t) => (
            <Chip key={t.code} label={t.label} selected={tags.includes(t.code)} onPress={() => toggleTag(t.code)} />
          ))}
        </View>
        <TextInput
          label="Private note (optional)"
          value={note}
          onChangeText={setNote}
          placeholder="What is on your mind?"
          multiline
          maxLength={1000}
        />
        <ErrorText message={save.error ? 'Could not save. Please try again.' : null} />
        <SuccessText message={saved} />
        <Button title={save.isPending ? 'Saving…' : 'Save'} onPress={onSave} disabled={save.isPending || (mood == null && energy == null && !tags.length && !note.trim())} />
      </Panel>

      {insights && insights.lowDays >= 5 ? (
        <Panel tone="blush">
          <Text style={styles.supportTitle}>{LOW_MOOD_SUPPORT.title}</Text>
          <Body>{LOW_MOOD_SUPPORT.body}</Body>
          <SafetyActions actions={regionActions(s.region, 'gp')} />
          <Pressable onPress={() => router.push('/sos')} accessibilityRole="button">
            <Text style={styles.link}>{t(s.prefs?.preferred_language, 'cycle.getHelpNow')}</Text>
          </Pressable>
        </Panel>
      ) : null}

      <SectionTitle icon={{ ios: 'chart.line.uptrend.xyaxis', android: 'show_chart' }} tone="rose">Mood across your cycle</SectionTitle>
      <Panel>
        {insights?.byPhase.some((p) => p.days > 0) ? (
          <>
            {insights.byPhase.map((p) => (
              <View key={p.phase} style={styles.phaseRow}>
                <View style={[styles.dot, { backgroundColor: PHASE_META[p.phase].color }]} />
                <Text style={styles.phaseName}>{PHASE_META[p.phase].name}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { width: `${((p.mood ?? 0) / 5) * 100}%`, backgroundColor: PHASE_META[p.phase].color }]} />
                </View>
                <Text style={styles.phaseValue}>{p.mood != null ? `${p.mood}/5` : '—'}</Text>
              </View>
            ))}
            <Text style={cycleStyles.muted}>Average logged mood per estimated phase over the last 6 months.</Text>
            {insights.note ? <Body>{insights.note}</Body> : null}
          </>
        ) : (
          <Body>Log your mood on a few days in each phase to see patterns here.</Body>
        )}
      </Panel>

      <SectionTitle icon={{ ios: 'clock.fill', android: 'schedule' }} tone="neutral">Recent entries</SectionTitle>
      {recent.length ? (
        <Panel>
          {recent.map((l) => (
            <View key={l.id} style={{ gap: 2 }}>
              <Text style={cycleStyles.label}>
                {format(keyToDisplayDate(l.log_date), 'EEE d MMM')}
                {l.mood != null ? ` · ${MOOD_SCALE[l.mood - 1]}` : ''}
                {l.energy != null ? ` · energy ${ENERGY_SCALE[l.energy - 1]?.toLowerCase()}` : ''}
              </Text>
              {l.mood_tags?.length ? <Text style={cycleStyles.muted}>{l.mood_tags.map(moodTagLabel).join(', ')}</Text> : null}
              {l.mood_note ? <Text style={styles.note}>{l.mood_note}</Text> : null}
            </View>
          ))}
        </Panel>
      ) : (
        <Panel>
          <Body>No mood entries yet.</Body>
        </Panel>
      )}

      <Disclaimer>
        Mood patterns are based on your own logs and estimated phases. They are not a diagnosis.
      </Disclaimer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  supportTitle: { fontSize: 16, fontWeight: '700', color: C.burgundy },
  link: { color: C.plum, fontWeight: '700', fontSize: 14, paddingVertical: 4 },
  phaseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  phaseName: { width: 118, fontSize: 13, color: C.ink, fontWeight: '600' },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: C.dayIdle, overflow: 'hidden' },
  bar: { height: 10, borderRadius: 5 },
  phaseValue: { width: 36, fontSize: 13, color: C.muted, textAlign: 'right' },
  note: { fontSize: 14, color: C.ink, lineHeight: 20 },
});
