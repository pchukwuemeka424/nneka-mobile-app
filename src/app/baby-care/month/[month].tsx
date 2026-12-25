import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  Badge,
  BodyText,
  BulletList,
  Button,
  HeroBanner,
  PageHeader,
  Screen,
  SectionCard,
} from '@/components/ui';
import { getBabyCareMonthContent } from '@/content/babyCareMonths';

const FIRST_MONTH = 3;
const LAST_MONTH = 24;

export default function BabyCareMonthScreen() {
  const router = useRouter();
  const { month } = useLocalSearchParams<{ month: string }>();
  const monthNumber = Math.min(LAST_MONTH, Math.max(FIRST_MONTH, Number(month) || FIRST_MONTH));
  const content = getBabyCareMonthContent(monthNumber);
  const goTo = (m: number) => router.replace(`/baby-care/month/${m}`);

  return (
    <Screen>
      <PageHeader eyebrow="Baby care" title={`Month ${monthNumber}`} onBack={() => router.back()} />

      <HeroBanner
        eyebrow={`Month ${monthNumber} of ${LAST_MONTH}`}
        title={content.title}
        subtitle={content.whatToExpect}
        icon={{ ios: 'figure.and.child.holdinghands', android: 'child_care' }}
      >
        <Badge onDark label="Growing every day" icon={{ ios: 'sparkles', android: 'auto_awesome' }} />
      </HeroBanner>

      <SectionCard title="Things to do" icon={{ ios: 'checklist', android: 'checklist' }}>
        <BulletList items={content.thingsToDo} tone="plum" icon={{ ios: 'checkmark', android: 'check' }} />
      </SectionCard>

      <SectionCard title="Feeding" icon={{ ios: 'drop.fill', android: 'water_drop' }} tone="amber">
        <BodyText>{content.feedingNote}</BodyText>
      </SectionCard>

      <SectionCard title="Play & development" icon={{ ios: 'puzzlepiece.fill', android: 'extension' }} tone="teal">
        <BodyText>{content.playAndDevelopment}</BodyText>
      </SectionCard>

      <SectionCard
        title="Clinic focus"
        icon={{ ios: 'stethoscope', android: 'stethoscope' }}
        tone="green"
        onPress={() => router.push('/baby-care/visits')}
      >
        <BodyText>{content.clinicFocus}</BodyText>
      </SectionCard>

      <SectionCard tinted tone="danger" title="Danger signs" icon={{ ios: 'exclamationmark.triangle.fill', android: 'warning' }}>
        <BodyText muted={false}>{content.dangerSigns}</BodyText>
      </SectionCard>

      <View style={styles.pager}>
        <Button
          title="‹ Previous"
          variant="outline"
          style={styles.flex}
          disabled={monthNumber <= FIRST_MONTH}
          onPress={() => goTo(monthNumber - 1)}
        />
        <Button
          title="Next ›"
          variant="outline"
          style={styles.flex}
          disabled={monthNumber >= LAST_MONTH}
          onPress={() => goTo(monthNumber + 1)}
        />
      </View>
      <Button title="Emergency SOS" variant="danger" onPress={() => router.push('/sos')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pager: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
