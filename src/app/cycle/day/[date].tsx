/**
 * Quick daily log (Flo-style): one category tab at a time, changes save automatically.
 * Red-flag symptoms trigger rule-based safety guidance immediately.
 * CLINICAL REVIEW REQUIRED — educational only.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { format } from 'date-fns';

import { Disclaimer, ErrorText } from '@/components/cycle/CycleUI';
import { LogTabs, type LogTabDef } from '@/components/cycle/log/LogTabs';
import { BodyTab } from '@/components/cycle/log/tabs/BodyTab';
import { FeelingsTab } from '@/components/cycle/log/tabs/FeelingsTab';
import { NotesTab } from '@/components/cycle/log/tabs/NotesTab';
import { PeriodTab } from '@/components/cycle/log/tabs/PeriodTab';
import { SexTab } from '@/components/cycle/log/tabs/SexTab';
import { SymptomsTab } from '@/components/cycle/log/tabs/SymptomsTab';
import { TestsTab } from '@/components/cycle/log/tabs/TestsTab';
import type { DayLogForm, Intimacy } from '@/components/cycle/log/tabs/types';
import { SafetyBanner } from '@/components/cycle/SafetyBanner';
import { Button, LoadingState, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { ENERGY_SCALE, MOOD_SCALE } from '@/content/cycle/mood';
import { PHASE_META } from '@/content/cycle/phases';
import { SYMPTOM_BY_CODE } from '@/content/cycle/symptoms';
import {
  analyseDailyFeeling,
  deleteDayLog,
  deleteSexualActivity,
  getDayLog,
  logSexualActivity,
  saveDayLog,
  startPeriod,
  updateSexualActivity,
  upsertMenstrualProfile,
  type FeelingInsightResponse,
} from '@/features/cycle/api';
import { cycleKeys, useCycleSnapshot, useCycleUserId, useInvalidateCycle, useSexualActivity } from '@/features/cycle/hooks';
import { addDaysKey, isDateKey, keyToDisplayDate } from '@/lib/cycle/dates';
import { phaseForDate } from '@/lib/cycle/engine';
import { assessSexualActivityRisks, type SexualActivityDetails } from '@/lib/cycle/pregnancyAwareness';
import { evaluateCycleSafety } from '@/lib/cycle/safety';

const SAVE_DELAY_MS = 700;

type Form = DayLogForm;

type LogTab = 'period' | 'symptoms' | 'feelings' | 'sex' | 'tests' | 'body' | 'notes';

const TABS: Omit<LogTabDef<LogTab>, 'done'>[] = [
  { key: 'period', label: 'Period', ios: 'drop.fill', android: 'water_drop' },
  { key: 'symptoms', label: 'Symptoms', ios: 'heart.text.square', android: 'monitor_heart' },
  { key: 'feelings', label: 'Feelings', ios: 'face.smiling', android: 'mood' },
  { key: 'sex', label: 'Sex', ios: 'heart.fill', android: 'favorite' },
  { key: 'tests', label: 'Tests', ios: 'cross.vial', android: 'science' },
  { key: 'body', label: 'Body', ios: 'bed.double', android: 'bedtime' },
  { key: 'notes', label: 'Notes', ios: 'square.and.pencil', android: 'edit_note' },
];

const EMPTY: Form = {
  flow: null,
  pain: null,
  mood: null,
  energy: null,
  notes: '',
  symptoms: {},
  discharge: null,
  pregnancyTest: null,
  ovulationTest: null,
  sexDrive: null,
  sleepHours: null,
  waterGlasses: null,
  weightKg: null,
  bbtCelsius: null,
};

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export default function DayLogScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  return <DayLog key={date} date={date} />;
}

function DayLog({ date }: { date: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useCycleUserId();
  const invalidate = useInvalidateCycle();
  const { data: s } = useCycleSnapshot();
  const valid = isDateKey(date);

  const existing = useQuery({
    queryKey: cycleKeys.scoped(userId ?? 'anon', 'day', date),
    queryFn: () => getDayLog(userId!, date),
    enabled: !!userId && valid,
  });

  const sexualLogEnabled = !!s?.profile?.sexual_log_enabled;
  const sexualEntries = useSexualActivity(sexualLogEnabled && valid);

  const [form, setForm] = useState<Form>(EMPTY);
  const [rev, setRev] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [logId, setLogId] = useState<string | null>(null);

  const [intimacy, setIntimacy] = useState<Intimacy>({ hadSex: false, protection: 'protected', method: null, ec: false });
  const [intimacyRev, setIntimacyRev] = useState(0);
  const [intimacyId, setIntimacyId] = useState<string | null>(null);
  const [intimacyLoaded, setIntimacyLoaded] = useState(false);
  const [enablingLog, setEnablingLog] = useState(false);

  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [startingPeriod, setStartingPeriod] = useState(false);
  const [periodStarted, setPeriodStarted] = useState(false);
  const [aiResult, setAiResult] = useState<FeelingInsightResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [tab, setTab] = useState<LogTab>('period');
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (existing.isLoading || loaded) return;
    const log = existing.data;
    if (log) {
      setLogId(log.id);
      setForm({
        flow: log.flow,
        pain: log.pain_level,
        mood: log.mood,
        energy: log.energy,
        notes: log.notes ?? '',
        symptoms: Object.fromEntries(log.symptoms.map((x) => [x.symptom_code, x.severity])),
        discharge: log.discharge,
        pregnancyTest: log.pregnancy_test,
        ovulationTest: log.ovulation_test,
        sexDrive: log.sex_drive,
        sleepHours: log.sleep_hours != null ? Number(log.sleep_hours) : null,
        waterGlasses: log.water_glasses,
        weightKg: log.weight_kg != null ? Number(log.weight_kg) : null,
        bbtCelsius: log.bbt_celsius != null ? Number(log.bbt_celsius) : null,
      });
    }
    setLoaded(true);
  }, [existing.data, existing.isLoading, loaded]);

  useEffect(() => {
    if (!sexualLogEnabled || sexualEntries.isLoading || intimacyLoaded) return;
    const entry = (sexualEntries.data ?? []).find((e) => e.activity_date === date);
    if (entry) {
      setIntimacyId(entry.id);
      setIntimacy({
        hadSex: true,
        protection: entry.details.protection ?? 'protected',
        method: entry.details.contraception_method ?? null,
        ec: !!entry.details.emergency_contraception,
      });
    }
    setIntimacyLoaded(true);
  }, [date, intimacyLoaded, sexualEntries.data, sexualEntries.isLoading, sexualLogEnabled]);

  const update = useCallback(<K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setRev((r) => r + 1);
  }, []);

  const updateIntimacy = useCallback((patch: Partial<Intimacy>) => {
    setIntimacy((i) => ({ ...i, ...patch }));
    setIntimacyRev((r) => r + 1);
  }, []);

  // --- Auto-save -----------------------------------------------------------
  const formRef = useRef(form);
  formRef.current = form;
  const intimacyRef = useRef(intimacy);
  intimacyRef.current = intimacy;
  const intimacyIdRef = useRef(intimacyId);
  intimacyIdRef.current = intimacyId;
  const pendingLog = useRef(false);
  const pendingIntimacy = useRef(false);

  const persistLog = useCallback(async () => {
    if (!userId) return;
    const f = formRef.current;
    setSaveState('saving');
    setError(null);
    try {
      const saved = await saveDayLog({
        userId,
        date,
        flow: f.flow,
        painLevel: f.pain,
        mood: f.mood,
        energy: f.energy,
        notes: f.notes,
        discharge: f.discharge,
        pregnancyTest: f.pregnancyTest,
        ovulationTest: f.ovulationTest,
        sexDrive: f.sexDrive,
        sleepHours: f.sleepHours,
        waterGlasses: f.waterGlasses,
        weightKg: f.weightKg,
        bbtCelsius: f.bbtCelsius,
        symptoms: Object.entries(f.symptoms).map(([code, severity]) => ({
          code,
          severity,
          category: SYMPTOM_BY_CODE.get(code)?.category ?? 'other',
        })),
      });
      setLogId(saved.id);
      await invalidate();
      setSaveState('saved');
    } catch (e) {
      setSaveState('error');
      setError(e instanceof Error ? e.message : 'Could not save.');
    }
  }, [date, invalidate, userId]);

  const persistIntimacy = useCallback(async () => {
    const i = intimacyRef.current;
    const id = intimacyIdRef.current;
    setSaveState('saving');
    try {
      if (i.hadSex) {
        const details: SexualActivityDetails = {
          protection: i.protection,
          condom_used: i.method === 'Condom',
          contraception_method: i.method,
          emergency_contraception: i.ec,
          pregnancy_intention: s?.profile?.pregnancy_intention ?? null,
        };
        if (id) await updateSexualActivity(id, date, details);
        else setIntimacyId(await logSexualActivity(date, details));
      } else if (id) {
        await deleteSexualActivity(id);
        setIntimacyId(null);
      }
      await invalidate();
      setSaveState('saved');
    } catch (e) {
      setSaveState('error');
      setError(e instanceof Error ? e.message : 'Could not save sexual activity.');
    }
  }, [date, invalidate, s?.profile?.pregnancy_intention]);

  const persistLogRef = useRef(persistLog);
  persistLogRef.current = persistLog;
  const persistIntimacyRef = useRef(persistIntimacy);
  persistIntimacyRef.current = persistIntimacy;

  const isFutureDay = !!s && date > s.today;

  useEffect(() => {
    if (rev === 0 || isFutureDay) return;
    pendingLog.current = true;
    const t = setTimeout(() => {
      pendingLog.current = false;
      void persistLogRef.current();
    }, SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [isFutureDay, rev]);

  useEffect(() => {
    if (intimacyRev === 0 || isFutureDay) return;
    pendingIntimacy.current = true;
    const t = setTimeout(() => {
      pendingIntimacy.current = false;
      void persistIntimacyRef.current();
    }, SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [intimacyRev, isFutureDay]);

  // Flush anything still waiting when the sheet closes or the day changes.
  useEffect(
    () => () => {
      if (pendingLog.current) void persistLogRef.current();
      if (pendingIntimacy.current) void persistIntimacyRef.current();
    },
    []
  );

  // --- Derived -------------------------------------------------------------
  const lateOrPositive =
    !!s?.phase?.isLate || form.pregnancyTest === 'positive' || form.pregnancyTest === 'faint_line';

  const safety = useMemo(
    () =>
      evaluateCycleSafety({
        region: s?.region ?? 'NG',
        symptoms: Object.keys(form.symptoms),
        flow: form.flow,
        painLevel: form.pain,
        possiblePregnancy: s?.profile?.pregnancy_intention === 'trying' || lateOrPositive,
      }),
    [form.flow, form.pain, form.symptoms, lateOrPositive, s?.profile?.pregnancy_intention, s?.region]
  );

  const sexRisks = useMemo(() => {
    if (!intimacy.hadSex || !s) return null;
    return assessSexualActivityRisks({
      date,
      today: s.today,
      protection: intimacy.protection,
      method: intimacy.method,
      emergencyContraception: intimacy.ec,
      calendarKind: s.calendar.get(date)?.kind ?? null,
      isPeriodDelayed: !!s.phase?.isLate,
      prediction: s.prediction,
    });
  }, [date, intimacy, s]);

  if (!valid) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + spacing.base, paddingHorizontal: spacing.base }]}>
        <ErrorText message="That date is not valid." />
        <Button title="Close" variant="outline" onPress={() => router.back()} />
      </View>
    );
  }

  const today = s?.today ?? date;
  const future = date > today;
  const canGoNext = addDaysKey(date, 1) <= today;
  const dayPhase = s?.prediction ? phaseForDate(s.prediction, date, s.latestPeriod?.end_date ?? null) : null;
  const phaseText = dayPhase
    ? dayPhase.isLate
      ? `Period ${dayPhase.daysLate} day${dayPhase.daysLate === 1 ? '' : 's'} late`
      : `Cycle day ${dayPhase.cycleDay}${dayPhase.phase ? ` · ${PHASE_META[dayPhase.phase].name}` : ''}`
    : null;

  const bleeding = form.flow === 'light' || form.flow === 'moderate' || form.flow === 'heavy';
  const periodRecordedHere =
    s?.calendar.get(date)?.kind === 'period_recorded' || !!s?.periods.some((p) => p.start_date === date);
  const askPeriodStart = bleeding && !periodRecordedHere && !s?.periodInProgress && !periodStarted;

  const goDay = (offset: number) => router.setParams({ date: addDaysKey(date, offset) });

  const recordPeriodStart = async () => {
    if (!userId) return;
    setStartingPeriod(true);
    try {
      await startPeriod({ userId, startDate: date });
      await invalidate();
      setPeriodStarted(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not record your period.');
    } finally {
      setStartingPeriod(false);
    }
  };

  const enableSexualLog = async () => {
    if (!userId) return;
    setEnablingLog(true);
    try {
      await upsertMenstrualProfile(userId, { sexual_log_enabled: true });
      await invalidate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not enable private log.');
    } finally {
      setEnablingLog(false);
    }
  };

  const getTips = async () => {
    setAiLoading(true);
    setError(null);
    try {
      const symptomLabels = Object.keys(form.symptoms).map((code) => SYMPTOM_BY_CODE.get(code)?.label ?? code);
      const extraContext = [
        form.flow ? `Bleeding flow: ${form.flow}` : null,
        form.pain !== null ? `Pain level: ${form.pain}/10` : null,
        form.discharge ? `Discharge: ${form.discharge.replace('_', ' ')}` : null,
        form.sleepHours != null ? `Sleep: ${form.sleepHours} hours` : null,
        form.notes.trim() || null,
      ]
        .filter(Boolean)
        .join('. ');
      const phaseName = s?.phase?.isLate ? 'Late period' : s?.phase?.phase ? PHASE_META[s.phase.phase].name : null;
      setAiResult(
        await analyseDailyFeeling({
          date,
          mood: form.mood,
          moodLabel: form.mood ? MOOD_SCALE[form.mood - 1] ?? null : null,
          energy: form.energy,
          energyLabel: form.energy ? ENERGY_SCALE[form.energy - 1] ?? null : null,
          symptoms: symptomLabels,
          notes: extraContext || null,
          phase: phaseName,
          cycleDay: s?.phase?.cycleDay ?? null,
          isLate: s?.phase?.isLate ?? false,
          daysLate: s?.phase?.daysLate ?? null,
        })
      );
    } catch {
      setError('Personalised tips are unavailable right now. Your log is still saved.');
    } finally {
      setAiLoading(false);
    }
  };

  const remove = async () => {
    if (!logId) return;
    pendingLog.current = false;
    setSaveState('saving');
    try {
      await deleteDayLog(logId);
      await invalidate();
      router.back();
    } catch (e) {
      setSaveState('error');
      setError(e instanceof Error ? e.message : 'Could not delete.');
    }
  };

  const statusText =
    saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Not saved' : null;

  // --- Tabs ----------------------------------------------------------------
  const doneByTab: Record<LogTab, boolean> = {
    period: !!form.flow || !!form.discharge,
    symptoms: Object.keys(form.symptoms).length > 0,
    feelings: form.mood != null || form.energy != null || form.pain != null,
    sex: !!form.sexDrive || intimacy.hadSex,
    tests: !!form.pregnancyTest || !!form.ovulationTest,
    body: form.sleepHours != null || form.waterGlasses != null || form.weightKg != null || form.bbtCelsius != null,
    notes: form.notes.trim().length > 0,
  };
  const tabs: LogTabDef<LogTab>[] = TABS.map((t) => ({ ...t, done: doneByTab[t.key] }));
  const nextTab = TABS[TABS.findIndex((t) => t.key === tab) + 1];

  const changeTab = (key: LogTab) => {
    setTab(key);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const daysLate = s?.phase?.isLate && date === today ? s.phase.daysLate ?? null : null;
  const tabProps = { form, update, disabled: future };

  return (
    <View style={styles.page}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.base) }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={styles.headerBtn}>
          <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={C.ink} size={16} />
        </Pressable>
        <View style={styles.dateNav}>
          <Pressable onPress={() => goDay(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous day">
            <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={C.plum} size={16} />
          </Pressable>
          <View style={styles.dateText}>
            <Text style={styles.dateTitle}>{date === today ? 'Today' : format(keyToDisplayDate(date), 'EEE, d MMM')}</Text>
            {phaseText ? <Text style={styles.dateSub}>{phaseText}</Text> : null}
          </View>
          <Pressable
            onPress={() => goDay(1)}
            disabled={!canGoNext}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Next day"
            style={!canGoNext && styles.disabled}
          >
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={C.plum} size={16} />
          </Pressable>
        </View>
        <View style={styles.status}>
          {statusText ? (
            <Text style={[styles.statusText, saveState === 'error' && { color: C.danger }]} accessibilityLiveRegion="polite">
              {statusText}
            </Text>
          ) : null}
        </View>
      </View>

      {!loaded ? (
        <LoadingState />
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.tabBar}>
            <LogTabs tabs={tabs} value={tab} onChange={changeTab} />
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {future ? <ErrorText message="You can only log today or past days." /> : null}
            <ErrorText message={error} />
            {saveState === 'error' ? <Button title="Try saving again" variant="outline" onPress={() => void persistLog()} /> : null}

            <SafetyBanner result={safety} />

            {tab === 'period' ? (
              <PeriodTab
                {...tabProps}
                daysLate={daysLate}
                onOpenLateGuide={() => router.push('/cycle/delayed')}
                askPeriodStart={askPeriodStart}
                startingPeriod={startingPeriod}
                periodStarted={periodStarted}
                onRecordPeriodStart={() => void recordPeriodStart()}
              />
            ) : null}
            {tab === 'symptoms' ? <SymptomsTab form={form} update={update} /> : null}
            {tab === 'feelings' ? <FeelingsTab {...tabProps} /> : null}
            {tab === 'sex' ? (
              <SexTab
                {...tabProps}
                sexualLogEnabled={sexualLogEnabled}
                enablingLog={enablingLog}
                canEnableLog={!!userId}
                onEnableLog={() => void enableSexualLog()}
                intimacy={intimacy}
                intimacyLoaded={intimacyLoaded}
                updateIntimacy={updateIntimacy}
                sexRisks={sexRisks}
              />
            ) : null}
            {tab === 'tests' ? <TestsTab {...tabProps} onStartPregnancy={() => router.push('/pregnancy')} /> : null}
            {tab === 'body' ? <BodyTab {...tabProps} /> : null}
            {tab === 'notes' ? (
              <NotesTab
                {...tabProps}
                date={date}
                aiResult={aiResult}
                aiLoading={aiLoading}
                onGetTips={() => void getTips()}
                canDelete={!!logId}
                onDelete={() => void remove()}
              />
            ) : null}

            <Disclaimer />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
            {nextTab ? (
              <>
                <Button title="Done" variant="outline" onPress={() => router.back()} style={styles.footerDone} />
                <Button title={`Next: ${nextTab.label}`} onPress={() => changeTab(nextTab.key)} style={styles.flex} />
              </>
            ) : (
              <Button title="Done" onPress={() => router.back()} style={styles.flex} />
            )}
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.pageBg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
    gap: 8,
    backgroundColor: C.pageBg,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  dateNav: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  dateText: { alignItems: 'center', minWidth: 130 },
  dateTitle: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: C.ink },
  dateSub: { fontSize: 12, lineHeight: 16, color: C.muted },
  status: { width: 64, alignItems: 'flex-end' },
  statusText: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: C.success },
  disabled: { opacity: 0.3 },
  tabBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    backgroundColor: C.pageBg,
  },
  scroll: { padding: spacing.base, gap: spacing.md },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
    backgroundColor: C.pageBg,
  },
  footerDone: { minWidth: 96 },
});
