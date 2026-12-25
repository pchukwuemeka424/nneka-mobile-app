import { ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  Badge,
  BodyText,
  BulletList,
  Button,
  ChoicePills,
  HeroBanner,
  PageHeader,
  Screen,
  SectionCard,
} from '@/components/ui';
import { ANC_VISIT_PACKS, getAncPack } from '@/content/ancVisitPacks';

export default function AncPackScreen() {
  const router = useRouter();
  const { packId } = useLocalSearchParams<{ packId: string }>();
  const pack = getAncPack(String(packId)) ?? ANC_VISIT_PACKS[0];

  return (
    <Screen>
      <PageHeader eyebrow="Antenatal care" title="Visit pack" onBack={() => router.back()} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.packs}>
        <ChoicePills
          options={ANC_VISIT_PACKS.map((item) => ({ value: item.id, label: item.visitLabel }))}
          value={pack.id}
          onChange={(id) => router.replace(`/anc/${id}`)}
        />
      </ScrollView>

      <HeroBanner
        eyebrow="Your visit"
        title={pack.visitLabel}
        subtitle={pack.typicalTiming}
        icon={{ ios: 'stethoscope', android: 'stethoscope' }}
      >
        <Badge onDark label="Bring your ANC card" icon={{ ios: 'doc.text', android: 'description' }} />
      </HeroBanner>

      <SectionCard title="What usually happens" icon={{ ios: 'list.bullet.clipboard', android: 'assignment' }}>
        <BulletList items={pack.whatHappens} tone="plum" />
      </SectionCard>

      <SectionCard title="Ask your clinician" icon={{ ios: 'questionmark.bubble', android: 'contact_support' }} tone="teal">
        <BulletList items={pack.whatToAsk} tone="teal" icon={{ ios: 'questionmark', android: 'help' }} />
      </SectionCard>

      <SectionCard title="Medicines focus" icon={{ ios: 'pills', android: 'medication' }} tone="amber">
        <BulletList items={pack.medicinesFocus} tone="amber" />
      </SectionCard>

      <SectionCard tinted tone="green" title="Malaria prevention" icon={{ ios: 'shield.lefthalf.filled', android: 'shield' }}>
        <BodyText>{pack.malariaNote}</BodyText>
      </SectionCard>

      <SectionCard
        tinted
        tone="danger"
        title="Danger signs"
        icon={{ ios: 'exclamationmark.triangle.fill', android: 'warning' }}
      >
        <BodyText muted={false}>{pack.dangerSignsReminder}</BodyText>
      </SectionCard>

      <View style={styles.actions}>
        <Button title="Add this visit to Visits" onPress={() => router.push('/(tabs)/care')} />
        <Button title="Emergency SOS" variant="danger" onPress={() => router.push('/sos')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  packs: { paddingRight: 16 },
  actions: { gap: 10 },
});
