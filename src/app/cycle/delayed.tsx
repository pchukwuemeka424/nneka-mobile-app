/**
 * Late-period intelligence: education on common causes plus an optional,
 * private questionnaire that maps to rule-based guidance. Never diagnoses.
 */

import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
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
import { SafetyActions } from '@/components/cycle/SafetyBanner';
import { Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import {
  DELAYED_QUESTIONS,
  DELAY_FACTORS,
  GUIDANCE_TEXT,
  INFECTION_NOTE,
  type DelayedAnswer,
  type DelayedQuestionId,
} from '@/content/cycle/delayed';
import { saveCycleAssessment } from '@/features/cycle/api';
import { useCycleSnapshot, useSexualActivity } from '@/features/cycle/hooks';
import { keyToDisplayDate } from '@/lib/cycle/dates';
import { evaluateDelayedPeriod, type DelayedGuidance } from '@/lib/cycle/delayed';
import { assessPregnancyAwareness } from '@/lib/cycle/pregnancyAwareness';
import { regionActions } from '@/lib/cycle/safety';

export default function DelayedPeriodScreen() {
  const router = useRouter();
  const { data: s } = useCycleSnapshot();
  const intimacy = useSexualActivity(!!s?.profile?.sexual_log_enabled);
  const [answers, setAnswers] = useState<Partial<Record<DelayedQuestionId, DelayedAnswer>>>({});
  const [result, setResult] = useState<DelayedGuidance | null>(null);
  const [saveState, setSaveState] = useState<{ ok?: string; err?: string }>({});
  const [saving, setSaving] = useState(false);

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Late period guide" />
        <LoadingState />
      </Screen>
    );
  }

  const delay = s.delay;
  const late = delay && delay.tier !== 'none' && delay.tier !== 'due_today';
  const awareness = assessPregnancyAwareness({
    entries: intimacy.data ?? [],
    lastPeriodStart: s.latestPeriod?.start_date ?? null,
    prediction: s.prediction,
    today: s.today,
  });

  const evaluate = () => {
    setSaveState({});
    setResult(
      evaluateDelayedPeriod({
        answers,
        delay: delay ?? { tier: 'none', daysLate: 0, daysSinceLastPeriodStart: 0 },
        daysSinceUnprotectedSex: awareness.daysSinceUnprotected,
        isIrregular: s.prediction?.isIrregular ?? false,
      })
    );
  };

  const save = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await saveCycleAssessment({
        answers: answers as Record<string, string>,
        guidanceCodes: result.codes,
        daysLate: delay?.daysLate ?? null,
      });
      setSaveState({ ok: 'Saved privately. Only you can see it.' });
    } catch (e) {
      setSaveState({ err: e instanceof Error ? e.message : 'Could not save.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Late period guide" />
      <HeroBanner
        tone="blush"
        eyebrow="Cycle variation is common"
        title="Why periods can be late"
        subtitle="Common reasons, an optional private check-in, and clear next steps."
        icon={{ ios: 'calendar.badge.exclamationmark', android: 'event_busy' }}
      />

      <Panel tone={late ? 'blush' : 'white'}>
        {s.prediction && delay ? (
          <>
            <Text style={{ fontSize: 18, fontWeight: '700', color: C.ink }}>
              {delay.tier === 'none'
                ? 'Your period is not late'
                : delay.tier === 'due_today'
                  ? 'Your period is estimated to start today'
                  : `Your period is ${delay.daysLate} day${delay.daysLate === 1 ? '' : 's'} later than estimated`}
            </Text>
            <Body>
              Estimated start: {format(keyToDisplayDate(s.prediction.nextPeriodStart), 'EEEE d MMMM')}. Day{' '}
              {delay.daysSinceLastPeriodStart + 1} since your last period started.
            </Body>
            {late && delay.withinPersonalVariation ? (
              <Body>This is still within the range your cycles usually vary by.</Body>
            ) : null}
          </>
        ) : (
          <Body>Log your last period so Nneka can tell whether your period is late.</Body>
        )}
      </Panel>

      <SectionTitle icon={{ ios: 'list.bullet.clipboard', android: 'assignment' }} tone="plum">Common reasons periods are late</SectionTitle>
      <Panel>
        {DELAY_FACTORS.map((f) => (
          <View key={f.title} style={{ gap: 2 }}>
            <Text style={cycleStyles.label}>{f.title}</Text>
            <Body>{f.body}</Body>
          </View>
        ))}
        <Text style={cycleStyles.label}>About infections</Text>
        <Body>{INFECTION_NOTE}</Body>
      </Panel>

      <SectionTitle icon={{ ios: 'checklist', android: 'checklist' }} tone="teal">Optional check-in</SectionTitle>
      <Body>Answer as many as you like. Your answers are encrypted and private.</Body>
      {DELAYED_QUESTIONS.map((q) => (
        <Panel key={q.id}>
          <Text style={cycleStyles.label}>{q.question}</Text>
          <View style={cycleStyles.wrap}>
            {q.options.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={answers[q.id] === o.value}
                onPress={() =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    if (next[q.id] === o.value) delete next[q.id];
                    else next[q.id] = o.value;
                    return next;
                  })
                }
              />
            ))}
          </View>
        </Panel>
      ))}
      <Button title="Show my guidance" onPress={evaluate} />

      {result ? (
        <>
          <SectionTitle icon={{ ios: 'sparkles', android: 'auto_awesome' }} tone="plum">Your guidance</SectionTitle>
          {result.codes.map((code) => {
            const g = GUIDANCE_TEXT[code];
            return (
              <Panel key={code} tone={g.tone === 'warning' ? 'blush' : g.tone === 'action' ? 'plum' : 'white'}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: g.tone === 'warning' ? C.burgundy : C.ink }}>{g.title}</Text>
                <Body>{g.body}</Body>
                {code === 'ectopic_warning' ? <SafetyActions actions={regionActions(s.region, 'emergency')} /> : null}
                {code === 'pain_assessment' || code === 'absent_90_evaluation' ? (
                  <SafetyActions actions={regionActions(s.region, 'gp')} />
                ) : null}
              </Panel>
            );
          })}
          {result.possiblePregnancy ? (
            <Button
              title="When to take a pregnancy test"
              variant="outline"
              onPress={() => router.push('/cycle/learn/when-to-take-a-pregnancy-test')}
            />
          ) : null}
          <ErrorText message={saveState.err} />
          <SuccessText message={saveState.ok} />
          {!saveState.ok ? <Button title="Save this check-in privately" variant="ghost" loading={saving} onPress={() => void save()} /> : null}
        </>
      ) : null}

      <Disclaimer>
        This guide cannot diagnose pregnancy or any condition.
      </Disclaimer>
    </Screen>
  );
}
