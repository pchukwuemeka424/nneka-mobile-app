/**
 * Nutrition & fitness coach: affordable meal ideas and movement suggestions
 * for each estimated phase. General wellbeing guidance, not a diet plan.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Body, Bullets, Chip, CycleHeader, Disclaimer, Panel, SectionTitle, cycleStyles } from '@/components/cycle/CycleUI';
import { PhaseBadge } from '@/components/cycle/Pickers';
import { Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { CYCLE_FITNESS_GUIDE, CYCLE_NUTRITION_COACH } from '@/content/cycle/learningCentre';
import { PHASE_META } from '@/content/cycle/phases';
import { useCycleSnapshot } from '@/features/cycle/hooks';
import { t } from '@/lib/i18n/messages';
import type { CyclePhase } from '@/lib/cycle/engine';

const PHASES: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];

export default function CycleCoachScreen() {
  const router = useRouter();
  const { data: s } = useCycleSnapshot();
  const current = s?.phase?.phase ?? null;
  const [picked, setPicked] = useState<CyclePhase | null>(null);

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Nutrition & fitness" />
        <LoadingState />
      </Screen>
    );
  }

  const phase = picked ?? current ?? 'follicular';
  const food = CYCLE_NUTRITION_COACH[phase];
  const move = CYCLE_FITNESS_GUIDE[phase];
  const meta = PHASE_META[phase];

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title={t(s.prefs?.preferred_language, 'cycle.coach')} />
      <HeroBanner
        eyebrow={phase === current ? 'Your phase now' : 'Previewing'}
        title={meta.name}
        subtitle={`${meta.tagline} Food and movement ideas to match.`}
        icon={{ ios: 'leaf.fill', android: 'eco' }}
      />

      <View style={cycleStyles.row}>
        <PhaseBadge phase={current} late={s.phase?.isLate} />
      </View>
      <View style={cycleStyles.wrap}>
        {PHASES.map((p) => (
          <Chip
            key={p}
            label={`${PHASE_META[p].name.replace(' phase', '')}${p === current ? ' · now' : ''}`}
            selected={p === phase}
            onPress={() => setPicked(p)}
          />
        ))}
      </View>

      <Panel tone="plum">
        <Text style={[styles.title, { color: meta.color }]}>{meta.name}</Text>
        <Body>{meta.tagline}</Body>
      </Panel>

      <SectionTitle icon={{ ios: 'fork.knife', android: 'restaurant' }} tone="amber">Eat well</SectionTitle>
      <Panel>
        <Body>{food.focus}</Body>
        <Meal label="Breakfast" items={food.breakfast} />
        <Meal label="Main meals" items={food.mains} />
        <Meal label="Snacks" items={food.snacks} />
        <Meal label="Drinks" items={food.drinks} />
        <View style={styles.tip}>
          <Text style={styles.tipLabel}>Budget tip</Text>
          <Body>{food.budgetTip}</Body>
        </View>
      </Panel>

      <SectionTitle icon={{ ios: 'figure.walk', android: 'directions_walk' }} tone="teal">Move well</SectionTitle>
      <Panel>
        <Body>{move.focus}</Body>
        <Bullets items={move.suggestions} />
        <View style={styles.caution}>
          <Text style={styles.cautionText}>{move.caution}</Text>
        </View>
      </Panel>

      <Button title="Read more in the learning centre" variant="outline" onPress={() => router.push('/cycle/learn')} />

      <Disclaimer>
        General wellbeing ideas, not a diet or exercise prescription. If you are pregnant, have a health condition or take medicines, check with a health professional first.
      </Disclaimer>
    </Screen>
  );
}

function Meal({ label, items }: { label: string; items: string[] }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={cycleStyles.label}>{label}</Text>
      <Bullets items={items} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '700' },
  tip: { backgroundColor: C.successSoft, borderRadius: 12, padding: 12, gap: 4 },
  tipLabel: { fontSize: 12, fontWeight: '700', color: C.success, textTransform: 'uppercase', letterSpacing: 0.5 },
  caution: { backgroundColor: C.warningSoft, borderRadius: 12, padding: 12 },
  cautionText: { fontSize: 14, color: C.warning, lineHeight: 20 },
});
