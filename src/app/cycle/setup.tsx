/**
 * Menstrual profile setup — every step after the first can be skipped and
 * edited later from Cycle settings.
 */

import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  Body,
  Chip,
  CycleHeader,
  Disclaimer,
  ErrorText,
  Panel,
  cycleStyles,
} from '@/components/cycle/CycleUI';
import { Button, DateField, HeroBanner, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { PMS_SYMPTOMS } from '@/content/cycle/symptoms';
import { getMenstrualProfile, startPeriod, upsertMenstrualProfile } from '@/features/cycle/api';
import { useCycleUserId, useInvalidateCycle } from '@/features/cycle/hooks';
import { deviceTimeZone, isDateKey, todayInTimeZone } from '@/lib/cycle/dates';
import type { CycleRegion, CycleRegularity, Json, PregnancyIntention } from '@/types/database';

const HISTORY_OPTIONS = [
  { id: 'pcos_diagnosed', label: 'Diagnosed with Polycystic Ovary Syndrome' },
  { id: 'endometriosis_diagnosed', label: 'Diagnosed with endometriosis' },
  { id: 'fibroids', label: 'Fibroids' },
  { id: 'thyroid_condition', label: 'Thyroid condition' },
  { id: 'heavy_periods', label: 'Usually heavy periods' },
  { id: 'painful_periods', label: 'Usually painful periods' },
  { id: 'hormonal_contraception', label: 'Using hormonal contraception' },
  { id: 'breastfeeding', label: 'Breastfeeding' },
  { id: 'recently_pregnant', label: 'Pregnant in the last year' },
];

const INTENTIONS: { value: PregnancyIntention; label: string }[] = [
  { value: 'trying', label: 'Trying to conceive' },
  { value: 'avoiding', label: 'Avoiding pregnancy' },
  { value: 'unsure', label: 'Not sure' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const STEPS = ['Last period', 'Your cycle', 'Earlier periods', 'Symptoms & health', 'Goals & privacy'];

function Stepper({ value, onChange, min, max, label }: { value: number; onChange: (n: number) => void; min: number; max: number; label: string }) {
  return (
    <View style={styles.stepper} accessibilityLabel={`${label}: ${value} days`}>
      <Pressable
        onPress={() => onChange(Math.max(min, value - 1))}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
        style={styles.stepBtn}
      >
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <View style={styles.stepValue}>
        <Text style={styles.stepNumber}>{value}</Text>
        <Text style={styles.stepUnit}>days</Text>
      </View>
      <Pressable
        onPress={() => onChange(Math.min(max, value + 1))}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
        style={styles.stepBtn}
      >
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

const setupArt = require('../../../assets/images/cycle/cycle-setup.jpg');

export default function CycleSetupScreen() {
  const router = useRouter();
  const userId = useCycleUserId();
  const invalidate = useInvalidateCycle();
  const timezone = deviceTimeZone();
  const today = todayInTimeZone(timezone);

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lmp, setLmp] = useState('');
  const [periodLength, setPeriodLength] = useState(5);
  const [cycleLength, setCycleLength] = useState(28);
  const [cycleUnsure, setCycleUnsure] = useState(false);
  const [regularity, setRegularity] = useState<CycleRegularity>('unsure');
  const [previous, setPrevious] = useState<string[]>([]);
  const [draftPrevious, setDraftPrevious] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [intention, setIntention] = useState<PregnancyIntention | null>(null);
  const [region, setRegion] = useState<CycleRegion>(timezone.startsWith('Europe/London') ? 'UK' : 'NG');
  const [aiConsent, setAiConsent] = useState(false);

  useEffect(() => {
    if (!userId) return;
    void getMenstrualProfile(userId).then((p) => {
      if (!p) return;
      setLmp(p.last_menstrual_period ?? '');
      setPeriodLength(p.baseline_period_length);
      setCycleLength(p.baseline_cycle_length);
      setCycleUnsure(p.baseline_source === 'default');
      setRegularity(p.regularity);
      setSymptoms(p.typical_symptoms);
      const h = (p.health_history ?? {}) as Record<string, unknown>;
      setHistory(Object.keys(h).filter((k) => h[k] === true));
      setIntention(p.pregnancy_intention);
      setRegion(p.region);
      setAiConsent(p.ai_context_consent);
    });
  }, [userId]);

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const finish = async () => {
    if (!userId) return;
    if (lmp && (!isDateKey(lmp) || lmp > today)) {
      setError('Your last period date cannot be in the future.');
      setStep(0);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await upsertMenstrualProfile(userId, {
        last_menstrual_period: lmp || null,
        baseline_cycle_length: cycleLength,
        baseline_period_length: periodLength,
        baseline_source: cycleUnsure ? 'default' : 'user',
        regularity,
        typical_symptoms: symptoms,
        health_history: Object.fromEntries(history.map((h) => [h, true])) as Json,
        pregnancy_intention: intention,
        region,
        timezone,
        ai_context_consent: aiConsent,
        setup_completed_at: new Date().toISOString(),
      });
      const starts = Array.from(new Set([lmp, ...previous].filter((d) => d && isDateKey(d) && d <= today)));
      for (const start of starts) {
        await startPeriod({ userId, startDate: start });
      }
      await invalidate();
      router.replace('/cycle');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your cycle profile.');
    } finally {
      setSaving(false);
    }
  };

  const optional = step >= 2;

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Set up your cycle" />
      <HeroBanner
        eyebrow={`Step ${step + 1} of ${STEPS.length}${optional ? ' · optional' : ''}`}
        title={STEPS[step]}
        subtitle="A few details help Nneka estimate your next period, phases and fertile window."
        image={setupArt}
      />
      <View style={styles.progress} accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <View key={s} style={[styles.progressBar, i <= step && styles.progressOn]} />
        ))}
      </View>

      <ErrorText message={error} />

      {step === 0 ? (
        <Panel>
          <Text style={styles.q}>When did your last period start?</Text>
          <Body>The first day of bleeding (not spotting). If you are not sure, pick your best guess — you can correct it later.</Body>
          <DateField
            value={lmp}
            onChange={setLmp}
            placeholder="Select date"
            maximumDate={new Date()}
            accessibilityLabel="Last period start date"
          />
          <Text style={styles.q}>How many days does your bleeding usually last?</Text>
          <Stepper value={periodLength} onChange={setPeriodLength} min={1} max={14} label="bleeding duration" />
        </Panel>
      ) : null}

      {step === 1 ? (
        <Panel>
          <Text style={styles.q}>How long is your usual cycle?</Text>
          <Body>From the first day of one period to the first day of the next. 21–35 days is typical.</Body>
          <Stepper value={cycleLength} onChange={setCycleLength} min={15} max={90} label="cycle length" />
          <Chip
            label="I’m not sure — learn from my logs"
            selected={cycleUnsure}
            onPress={() => setCycleUnsure(!cycleUnsure)}
          />
          <Text style={styles.q}>Are your periods usually regular?</Text>
          <View style={cycleStyles.wrap}>
            {(['regular', 'irregular', 'unsure'] as const).map((r) => (
              <Chip
                key={r}
                label={r === 'regular' ? 'Regular' : r === 'irregular' ? 'Irregular' : 'Not sure'}
                selected={regularity === r}
                onPress={() => setRegularity(r)}
              />
            ))}
          </View>
        </Panel>
      ) : null}

      {step === 2 ? (
        <Panel>
          <Text style={styles.q}>Do you remember earlier period start dates?</Text>
          <Body>Adding 2–3 earlier dates helps Nneka personalise predictions straight away.</Body>
          <DateField
            value={draftPrevious}
            onChange={setDraftPrevious}
            placeholder="Add an earlier start date"
            maximumDate={new Date()}
            accessibilityLabel="Earlier period start date"
          />
          <Button
            title="Add date"
            variant="outline"
            disabled={!draftPrevious || previous.includes(draftPrevious) || draftPrevious === lmp}
            onPress={() => {
              setPrevious([...previous, draftPrevious].sort().reverse());
              setDraftPrevious('');
            }}
          />
          <View style={cycleStyles.wrap}>
            {previous.map((d) => (
              <Chip key={d} label={`${d}  ✕`} selected onPress={() => setPrevious(previous.filter((x) => x !== d))} accessibilityHint="Removes this date" />
            ))}
          </View>
        </Panel>
      ) : null}

      {step === 3 ? (
        <>
          <Panel>
            <Text style={styles.q}>Which symptoms do you usually get before or during your period?</Text>
            <View style={cycleStyles.wrap}>
              {PMS_SYMPTOMS.map((s) => (
                <Chip key={s.code} label={s.label} selected={symptoms.includes(s.code)} onPress={() => setSymptoms(toggle(symptoms, s.code))} />
              ))}
            </View>
          </Panel>
          <Panel>
            <Text style={styles.q}>Relevant menstrual health history</Text>
            <Body>Only add what a clinician has told you. This helps Nneka explain why predictions may vary — it is never used to diagnose.</Body>
            <View style={cycleStyles.wrap}>
              {HISTORY_OPTIONS.map((h) => (
                <Chip key={h.id} label={h.label} selected={history.includes(h.id)} onPress={() => setHistory(toggle(history, h.id))} />
              ))}
            </View>
          </Panel>
        </>
      ) : null}

      {step === 4 ? (
        <>
          <Panel>
            <Text style={styles.q}>Pregnancy intention (optional)</Text>
            <Body>Nneka never assumes this. It only changes which education you see.</Body>
            <View style={cycleStyles.wrap}>
              {INTENTIONS.map((i) => (
                <Chip key={i.value} label={i.label} selected={intention === i.value} onPress={() => setIntention(intention === i.value ? null : i.value)} />
              ))}
            </View>
          </Panel>
          <Panel>
            <Text style={styles.q}>Where do you get care?</Text>
            <Body>Used to show the right emergency numbers and services.</Body>
            <View style={cycleStyles.wrap}>
              <Chip label="Nigeria" selected={region === 'NG'} onPress={() => setRegion('NG')} />
              <Chip label="United Kingdom" selected={region === 'UK'} onPress={() => setRegion('UK')} />
              <Chip label="Elsewhere" selected={region === 'other'} onPress={() => setRegion('other')} />
            </View>
          </Panel>
          <Panel tone="plum">
            <Text style={styles.q}>Let Ask Nneka use your cycle data?</Text>
            <Body>
              With your permission, Ask Nneka can use your recorded dates and symptoms to personalise answers.
              You can change this any time. Your data is never used for advertising.
            </Body>
            <View style={cycleStyles.wrap}>
              <Chip label="Yes, personalise answers" selected={aiConsent} onPress={() => setAiConsent(true)} />
              <Chip label="No thanks" selected={!aiConsent} onPress={() => setAiConsent(false)} />
            </View>
          </Panel>
        </>
      ) : null}

      <View style={styles.nav}>
        {step > 0 ? (
          <Button title="Back" variant="outline" onPress={() => setStep(step - 1)} style={styles.flex} />
        ) : null}
        {step < STEPS.length - 1 ? (
          <Button
            title={optional ? 'Next' : 'Continue'}
            onPress={() => setStep(step + 1)}
            style={styles.flex}
          />
        ) : (
          <Button title="Finish" loading={saving} onPress={() => void finish()} style={styles.flex} />
        )}
      </View>
      {optional && step < STEPS.length - 1 ? (
        <Button title="Skip the rest and finish" variant="ghost" loading={saving} onPress={() => void finish()} />
      ) : null}

      <Disclaimer>
        Your cycle data is private, encrypted in transit and at rest, and only visible to you. You can export or delete it from Cycle settings.
      </Disclaimer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  progress: { flexDirection: 'row', gap: 4 },
  progressBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.border },
  progressOn: { backgroundColor: C.plum },
  q: { fontSize: 16, fontWeight: '700', color: C.ink, marginTop: spacing.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, alignSelf: 'center' },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.white,
  },
  stepBtnText: { fontSize: 24, color: C.plum, fontWeight: '600' },
  stepValue: { alignItems: 'center', minWidth: 80 },
  stepNumber: { fontSize: 36, fontWeight: '700', color: C.ink },
  stepUnit: { fontSize: 12, color: C.muted },
  nav: { flexDirection: 'row', gap: spacing.sm },
});
