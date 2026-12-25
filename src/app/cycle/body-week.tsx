import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Chip, CycleHeader, Disclaimer, NavTile, SectionTitle, cycleStyles } from '@/components/cycle/CycleUI';
import { Badge, BulletList, HeroBanner, LabeledText, LoadingState, Screen, SectionCard, Text } from '@/components/ui';
import { brand } from '@/constants/theme';
import { BODY_THIS_WEEK, LATE_PERIOD_WEEK } from '@/content/cycle/bodyThisWeek';
import { PHASE_META, articlesForPhase } from '@/content/cycle/phases';
import { useCycleSnapshot } from '@/features/cycle/hooks';
import type { CyclePhase } from '@/lib/cycle/engine';

const PHASES: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];
const bodyWoman = require('../../../assets/images/cycle/cycle-body-woman.jpg');

export default function BodyThisWeekScreen() {
  const router = useRouter();
  const { data: s } = useCycleSnapshot();
  const [preview, setPreview] = useState<CyclePhase | null>(null);

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Your body this week" />
        <LoadingState />
      </Screen>
    );
  }

  const current = s.phase?.phase ?? null;
  const shown = preview ?? current;
  const late = !preview && !!s.phase?.isLate;
  const content = late ? LATE_PERIOD_WEEK : shown ? BODY_THIS_WEEK[shown] : null;
  const isPreview = !!preview && preview !== current;

  const heroTitle = late ? 'Your period is late' : shown ? PHASE_META[shown].name : 'Your cycle';
  const heroEyebrow = isPreview
    ? 'Previewing another phase'
    : s.phase
      ? `Cycle day ${s.phase.cycleDay}`
      : 'Not set up yet';
  const heroSubtitle = late
    ? 'Cycle variation is common. Here is what may be going on and when to check in.'
    : shown
      ? PHASE_META[shown].tagline
      : 'Log a period to personalise this.';

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Your body this week" subtitle="Based on your recorded dates." />

      <HeroBanner eyebrow={heroEyebrow} title={heroTitle} subtitle={heroSubtitle} image={bodyWoman}>
        <Badge onDark label={isPreview ? 'Preview' : 'Now'} icon={{ ios: 'drop.fill', android: 'water_drop' }} />
        <Badge onDark dashed label="Estimated" />
      </HeroBanner>

      <View style={styles.phaseBlock}>
        <Text style={styles.phaseLabel}>Explore each phase</Text>
        <View style={cycleStyles.wrap}>
          {PHASES.map((p) => (
            <Chip
              key={p}
              label={`${PHASE_META[p].name}${p === current ? ' (now)' : ''}`}
              selected={shown === p && !late}
              onPress={() => setPreview(p === current ? null : p)}
            />
          ))}
        </View>
      </View>

      {content ? (
        <>
          <SectionCard
            tinted
            tone="plum"
            eyebrow="Inside your body"
            title="What is happening"
            icon={{ ios: 'sparkles', android: 'auto_awesome' }}
          >
            <Text style={styles.body}>{content.insideTheBody}</Text>
            <LabeledText label="Hormones">{content.hormones}</LabeledText>
          </SectionCard>

          <SectionCard
            title="You might notice"
            icon={{ ios: 'waveform.path.ecg', android: 'monitor_heart' }}
            tone="rose"
          >
            <BulletList items={content.possibleSymptoms} tone="rose" />
            <View style={styles.normalBox}>
              <LabeledText label="What is normal" tone="green">
                {content.normalVariation}
              </LabeledText>
            </View>
          </SectionCard>

          <SectionCard title="Food ideas" icon={{ ios: 'fork.knife', android: 'restaurant' }} tone="amber">
            <BulletList items={content.nutrition} tone="amber" />
          </SectionCard>
          <SectionCard title="Movement" icon={{ ios: 'figure.walk', android: 'directions_walk' }} tone="teal">
            <BulletList items={content.activity} tone="teal" />
          </SectionCard>

          <SectionCard title="Self-care" icon={{ ios: 'heart.fill', android: 'favorite' }} tone="plum">
            <BulletList items={content.selfCare} tone="plum" icon={{ ios: 'checkmark', android: 'check' }} />
          </SectionCard>

          <SectionCard
            tinted
            tone="danger"
            title="When to get medical help"
            icon={{ ios: 'cross.case.fill', android: 'medical_services' }}
          >
            <BulletList items={content.seekCare} tone="danger" />
          </SectionCard>

          {shown && !late ? (
            <>
              <SectionTitle>Read more</SectionTitle>
              <View style={cycleStyles.wrap}>
                {articlesForPhase(shown)
                  .slice(0, 4)
                  .map((a) => (
                    <NavTile
                      key={a.slug}
                      title={a.title}
                      subtitle={a.summary}
                      href={`/cycle/learn/${a.slug}`}
                      icon="book"
                      androidIcon="menu_book"
                    />
                  ))}
              </View>
            </>
          ) : (
            <SectionCard
              title="Open the late period guide"
              eyebrow="Next step"
              icon={{
                ios: 'calendar.badge.exclamationmark',
                android: 'event_busy',
              }}
              onPress={() => router.push('/cycle/delayed')}
            />
          )}
        </>
      ) : (
        <SectionCard title="Nothing to show yet" icon={{ ios: 'drop', android: 'water_drop' }}>
          <Text style={styles.body}>Log your last period to see what your body may be doing this week.</Text>
        </SectionCard>
      )}

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  phaseBlock: { gap: 10 },
  phaseLabel: { fontSize: 13, fontWeight: '800', color: brand.ink },
  body: { fontSize: 14, lineHeight: 21, color: brand.muted },
  normalBox: { backgroundColor: '#F2F8F3', borderRadius: 14, padding: 12 },
});
