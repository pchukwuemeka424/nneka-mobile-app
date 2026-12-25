/**
 * Premenstrual Syndrome intelligence: symptoms that recur before periods, self-care tips and
 * prompts to seek assessment. Never diagnoses Premenstrual Syndrome or Premenstrual Dysphoric Disorder.
 */

import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';

import {
  Body,
  Bullets,
  Chip,
  CycleHeader,
  Disclaimer,
  InsightCard,
  Panel,
  SectionTitle,
  cycleStyles,
} from '@/components/cycle/CycleUI';
import { SafetyActions } from '@/components/cycle/SafetyBanner';
import { Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { PMS_SYMPTOMS, SYMPTOM_BY_CODE, symptomLabel } from '@/content/cycle/symptoms';
import { useCycleSnapshot } from '@/features/cycle/hooks';
import { keyToDisplayDate } from '@/lib/cycle/dates';
import { regionActions } from '@/lib/cycle/safety';

export default function CycleSymptomsScreen() {
  const router = useRouter();
  const { data: s } = useCycleSnapshot();
  const [tipCode, setTipCode] = useState<string | null>(null);

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Symptoms & Premenstrual Syndrome" />
        <LoadingState />
      </Screen>
    );
  }

  const { pms } = s;
  const recentLogs = s.recentDayLogs.filter((d) => d.symptoms.length > 0).slice(0, 7);
  const selectedTip = tipCode ? SYMPTOM_BY_CODE.get(tipCode) : null;

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Symptoms & PMS" />
      <HeroBanner
        eyebrow="Premenstrual patterns"
        title={pms.recurring.length ? `${pms.recurring.length} recurring symptom${pms.recurring.length === 1 ? '' : 's'}` : 'Spot your patterns'}
        subtitle="Patterns from your daily logs in the days before each period."
        icon={{ ios: 'waveform.path.ecg', android: 'monitor_heart' }}
      />

      <Button title="Log today's symptoms" onPress={() => router.push(`/cycle/day/${s.today}`)} />

      {s.pmsHeadsUp ? <InsightCard title={s.pmsHeadsUp.title} body={s.pmsHeadsUp.body} icon="sparkles" androidIcon="auto_awesome" /> : null}

      <SectionTitle icon={{ ios: 'waveform.path.ecg', android: 'monitor_heart' }} tone="rose">Your recurring premenstrual symptoms</SectionTitle>
      {pms.recurring.length ? (
        <Panel>
          {pms.recurring.map((r) => (
            <View key={r.code} style={{ gap: 2 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{r.label}</Text>
              <Text style={cycleStyles.muted}>
                Before {r.cyclesWithSymptom} of your last {r.cyclesConsidered} periods · usually{' '}
                {r.averageSeverity >= 2.5 ? 'severe' : r.averageSeverity >= 1.5 ? 'moderate' : 'mild'}
              </Text>
            </View>
          ))}
        </Panel>
      ) : (
        <Panel>
          <Body>
            {pms.completedCyclesWithLogs < 2
              ? 'Log symptoms on the days before your period for at least two cycles, and Nneka will look for patterns.'
              : 'No symptoms have recurred before your recent periods. Keep logging to see patterns.'}
          </Body>
        </Panel>
      )}

      {pms.flags.length ? (
        <Panel tone="blush">
          {pms.flags.map((f) => (
            <View key={f.code} style={{ gap: 4 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.burgundy }}>{f.title}</Text>
              <Body>{f.message}</Body>
            </View>
          ))}
          <SafetyActions actions={regionActions(s.region, 'gp')} />
        </Panel>
      ) : null}

      <SectionTitle icon={{ ios: 'heart.fill', android: 'favorite' }} tone="rose">Self-care tips</SectionTitle>
      <Text style={cycleStyles.muted}>Choose a symptom to see ideas that may help.</Text>
      <View style={cycleStyles.wrap}>
        {PMS_SYMPTOMS.filter((x) => x.tips.length).map((x) => (
          <Chip key={x.code} label={x.label} selected={tipCode === x.code} onPress={() => setTipCode(tipCode === x.code ? null : x.code)} />
        ))}
      </View>
      {selectedTip ? (
        <Panel tone="plum">
          <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{selectedTip.label}</Text>
          <Bullets items={selectedTip.tips} />
        </Panel>
      ) : null}

      <SectionTitle icon={{ ios: 'clock.fill', android: 'schedule' }} tone="neutral">Recent logs</SectionTitle>
      {recentLogs.length ? (
        <Panel>
          {recentLogs.map((d) => (
            <View key={d.id} style={{ gap: 2 }}>
              <Text style={cycleStyles.label}>{format(keyToDisplayDate(d.log_date), 'EEE d MMM')}</Text>
              <Text style={cycleStyles.muted}>{d.symptoms.map((x) => symptomLabel(x.symptom_code)).join(', ')}</Text>
            </View>
          ))}
        </Panel>
      ) : (
        <Panel>
          <Body>No symptoms logged in the last two weeks.</Body>
        </Panel>
      )}

      <Disclaimer>
        Symptom patterns are not a diagnosis of Premenstrual Syndrome, Premenstrual Dysphoric Disorder or any other condition.
      </Disclaimer>
    </Screen>
  );
}
