import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  Badge,
  BodyText,
  Button,
  HeroBanner,
  LabeledText,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  TextInput,
} from '@/components/ui';
import { getOmugwoDayContent, OMUGWO_TOTAL_DAYS } from '@/content/omugwoDays';
import { fetchCaregiverInviteByCode } from '@/features/omugwo/api';
import type { CaregiverInvite } from '@/types/database';

export default function CaregiverScreen() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState<CaregiverInvite | null>(null);
  const [day, setDay] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const content = getOmugwoDayContent(day);

  const openInvite = async () => {
    setLoading(true);
    setError(null);
    try {
      const row = await fetchCaregiverInviteByCode(code);
      if (!row) {
        setError('Invite not found or revoked.');
        setInvite(null);
        return;
      }
      setInvite(row);
      setDay(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open invite.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <PageHeader eyebrow="Omugwo" title="Caregiver view" onBack={() => router.back()} />

      {!invite ? (
        <HeroBanner
          tone="blush"
          title="Helping a new mother?"
          subtitle="Enter the private code she shared to follow her daily recovery checklist. View-only — no public community."
          icon={{ ios: 'person.2.fill', android: 'group' }}
        />
      ) : null}

      <SectionCard title="Helper access" icon={{ ios: 'key.fill', android: 'key' }}>
        <TextInput label="Invite code" autoCapitalize="characters" value={code} onChangeText={setCode} />
        <Button title="Open checklist" loading={loading} onPress={() => void openInvite()} />
        <StatusMessage kind="danger" message={error} />
      </SectionCard>

      {invite ? (
        <>
          <HeroBanner
            eyebrow={`Day ${day} of ${OMUGWO_TOTAL_DAYS}`}
            title={content.title}
            subtitle={`Helping ${invite.caregiver_name}${invite.relationship ? ` · ${invite.relationship}` : ''}`}
            icon={{ ios: 'heart.circle.fill', android: 'volunteer_activism' }}
          >
            <Badge onDark label="View only" icon={{ ios: 'eye', android: 'visibility' }} />
          </HeroBanner>

          <SectionCard tinted tone="plum" title="Your tip today" icon={{ ios: 'lightbulb.fill', android: 'lightbulb' }}>
            <BodyText muted={false}>{content.caregiverTip}</BodyText>
          </SectionCard>

          <SectionCard title="Today’s care" icon={{ ios: 'list.bullet.clipboard', android: 'assignment' }} tone="teal">
            <LabeledText label="Mother recovery">{content.motherRecovery}</LabeledText>
            <LabeledText label="Newborn care">{content.newbornCare}</LabeledText>
          </SectionCard>

          <SectionCard tinted tone="danger" title="Watch for danger" icon={{ ios: 'exclamationmark.triangle.fill', android: 'warning' }}>
            <BodyText muted={false}>{content.safetyNote}</BodyText>
          </SectionCard>

          <View style={styles.pager}>
            <Button
              title="‹ Previous day"
              variant="outline"
              style={styles.flex}
              disabled={day <= 1}
              onPress={() => setDay((d) => Math.max(1, d - 1))}
            />
            <Button
              title="Next day ›"
              variant="outline"
              style={styles.flex}
              disabled={day >= OMUGWO_TOTAL_DAYS}
              onPress={() => setDay((d) => Math.min(OMUGWO_TOTAL_DAYS, d + 1))}
            />
          </View>
          <Button title="Emergency SOS guidance" variant="danger" onPress={() => router.push('/sos')} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pager: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1, paddingHorizontal: 8 },
});
