import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import {
  Badge,
  BodyText,
  Button,
  ChoicePills,
  HeroBanner,
  InfoNote,
  LabeledText,
  ListRow,
  LoadingState,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  Text,
  TextInput,
} from '@/components/ui';
import { brand, spacing } from '@/constants/theme';
import { getOmugwoDayContent, omugwoDayFromBirth, OMUGWO_TOTAL_DAYS } from '@/content/omugwoDays';
import {
  createCaregiverInvite,
  getOmugwoProgress,
  listCaregiverInvites,
  listPostpartumMoodLogs,
  logPostpartumMood,
  markOmugwoDayComplete,
  startOmugwo,
} from '@/features/omugwo/api';
import { fetchLatestDeliveredPregnancy } from '@/features/pregnancy/api';
import { getNotificationPreferences } from '@/features/messaging/api';
import { t, type AppLanguage } from '@/lib/i18n/messages';
import { syncRemindersAfterChange } from '@/lib/notifications/reminders/current';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import type { CaregiverInvite, OmugwoProgress, PostpartumMoodLog } from '@/types/database';

export default function OmugwoScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);

  const [progress, setProgress] = useState<OmugwoProgress | null>(null);
  const [day, setDay] = useState(1);
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverPhone, setCaregiverPhone] = useState('');
  const [invites, setInvites] = useState<CaregiverInvite[]>([]);
  const [mood, setMood] = useState(3);
  const [anxiety, setAnxiety] = useState(2);
  const [moodLogs, setMoodLogs] = useState<PostpartumMoodLog[]>([]);
  const [deliveredId, setDeliveredId] = useState<string | null>(null);
  const [lang, setLang] = useState<AppLanguage>('en');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const content = getOmugwoDayContent(day);
  const dayDone = (progress?.completed_days ?? []).includes(day);

  const reload = useCallback(async () => {
    if (!userId) return;
    const [delivered, prefs, inviteRows, logs] = await Promise.all([
      fetchLatestDeliveredPregnancy(userId),
      getNotificationPreferences(userId),
      listCaregiverInvites(userId),
      listPostpartumMoodLogs(userId),
    ]);
    if (prefs?.preferred_language) setLang(prefs.preferred_language as AppLanguage);
    setInvites(inviteRows);
    setMoodLogs(logs);
    if (!delivered?.birth_date) {
      setDeliveredId(null);
      setProgress(null);
      return;
    }
    setDeliveredId(delivered.id);
    let row = await getOmugwoProgress(delivered.id);
    if (!row) {
      row = await startOmugwo({
        userId,
        pregnancyId: delivered.id,
        birthDate: delivered.birth_date,
      });
      syncRemindersAfterChange();
    }
    setProgress(row);
    setDay(omugwoDayFromBirth(delivered.birth_date));
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void reload()
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load Omugwo.'))
        .finally(() => setInitialLoading(false));
    }, [reload])
  );

  useRealtimeTable(['pregnancies', 'omugwo_progress', 'caregiver_invites', 'postpartum_mood_logs'], () => {
    void reload().catch(() => undefined);
  });

  const completeDay = async () => {
    if (!progress) return;
    setLoading(true);
    try {
      const updated = await markOmugwoDayComplete({
        progressId: progress.id,
        day,
        completedDays: progress.completed_days ?? [],
      });
      setProgress(updated);
      syncRemindersAfterChange();
      setMessage(`Day ${day} marked done.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update day.');
    } finally {
      setLoading(false);
    }
  };

  const inviteCaregiver = async () => {
    if (!userId || !deliveredId || !caregiverName.trim()) return;
    setLoading(true);
    try {
      const invite = await createCaregiverInvite({
        motherUserId: userId,
        pregnancyId: deliveredId,
        caregiverName: caregiverName.trim(),
        caregiverPhone: caregiverPhone.trim() || undefined,
      });
      setCaregiverName('');
      setCaregiverPhone('');
      setMessage(`Share this code with your helper: ${invite.invite_code}`);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create invite.');
    } finally {
      setLoading(false);
    }
  };

  const saveMood = async () => {
    if (!userId || !deliveredId) return;
    setLoading(true);
    try {
      const log = await logPostpartumMood({
        userId,
        pregnancyId: deliveredId,
        omugwoDay: day,
        mood,
        anxiety,
      });
      syncRemindersAfterChange();
      if (log.needs_support) {
        setMessage(
          'Thanks for checking in. Low mood or high anxiety — talk to your caregiver or clinic. Use SOS if you feel unsafe.'
        );
      } else {
        setMessage('Mood check-in saved. This is screening support, not a diagnosis.');
      }
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save mood log.');
    } finally {
      setLoading(false);
    }
  };

  const completed = progress?.completed_days?.length ?? 0;

  return (
    <Screen>
      <PageHeader eyebrow="After birth" title={t(lang, 'omugwo.title')} onBack={() => router.back()} />

      {initialLoading ? (
        <LoadingState label="Loading your Omugwo plan…" />
      ) : !deliveredId ? (
        <>
          <HeroBanner
            tone="blush"
            title="Has your baby arrived?"
            subtitle={`Record the birth in Baby Care. Your ${OMUGWO_TOTAL_DAYS}-day Omugwo recovery plan starts automatically.`}
            icon={{ ios: 'figure.and.child.holdinghands', android: 'child_care' }}
          />
          <Button title="Record the birth in Baby Care" onPress={() => router.push('/baby-care')} />
        </>
      ) : (
        <>
          <HeroBanner
            eyebrow={`Day ${day} of ${OMUGWO_TOTAL_DAYS}`}
            title={content.title}
            subtitle={`${completed} of ${OMUGWO_TOTAL_DAYS} days completed`}
            icon={{ ios: 'heart.circle.fill', android: 'volunteer_activism' }}
          >
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round((completed / OMUGWO_TOTAL_DAYS) * 100)}%` }]} />
            </View>
            {dayDone ? <Badge onDark label="Done" icon={{ ios: 'checkmark', android: 'check' }} /> : null}
          </HeroBanner>

          <SectionCard title="Mother recovery" icon={{ ios: 'figure.mind.and.body', android: 'self_improvement' }}>
            <BodyText>{content.motherRecovery}</BodyText>
          </SectionCard>

          <SectionCard title="Newborn care" icon={{ ios: 'figure.and.child.holdinghands', android: 'child_care' }} tone="teal">
            <BodyText>{content.newbornCare}</BodyText>
          </SectionCard>

          <SectionCard tinted tone="amber" title="Tradition" icon={{ ios: 'leaf.fill', android: 'eco' }}>
            <BodyText>{content.traditionalNote}</BodyText>
            <LabeledText label="Caregiver tip">{content.caregiverTip}</LabeledText>
          </SectionCard>

          <SectionCard tinted tone="danger" title="Safety" icon={{ ios: 'exclamationmark.triangle.fill', android: 'warning' }}>
            <BodyText muted={false}>{content.safetyNote}</BodyText>
          </SectionCard>

          {content.pncReminder ? <InfoNote title="Postnatal check">{content.pncReminder}</InfoNote> : null}

          <View style={styles.row}>
            <Button
              title="‹ Previous"
              variant="outline"
              style={styles.flex}
              disabled={day <= 1}
              onPress={() => setDay((d) => Math.max(1, d - 1))}
            />
            <Button
              title="Next ›"
              variant="outline"
              style={styles.flex}
              disabled={day >= OMUGWO_TOTAL_DAYS}
              onPress={() => setDay((d) => Math.min(OMUGWO_TOTAL_DAYS, d + 1))}
            />
          </View>
          <Button
            title={dayDone ? `Day ${day} done` : 'Mark this day done'}
            variant={dayDone ? 'secondary' : 'primary'}
            disabled={dayDone}
            loading={loading}
            onPress={() => void completeDay()}
          />

          <SectionCard title="How are you feeling?" icon={{ ios: 'face.smiling', android: 'mood' }} tone="rose">
            <BodyText>A quick check on your mood after birth. This is support, not a diagnosis.</BodyText>
            <Text style={styles.label}>Your mood today</Text>
            <ChoicePills options={MOOD_CHOICES} value={mood} onChange={setMood} />
            <Text style={styles.label}>How worried or anxious do you feel?</Text>
            <ChoicePills options={ANXIETY_CHOICES} value={anxiety} onChange={setAnxiety} />
            <Button title="Save check-in" loading={loading} onPress={() => void saveMood()} />
            {moodLogs.slice(0, 3).map((log, index, list) => (
              <ListRow
                key={log.id}
                icon={{ ios: 'calendar', android: 'calendar_today' }}
                tone="rose"
                title={MOOD_CHOICES.find((c) => c.value === log.mood)?.label ?? `Mood ${log.mood}`}
                subtitle={`${new Date(log.created_at).toLocaleDateString()}${log.needs_support ? ' · reach out for support' : ''}`}
                last={index === list.length - 1}
              />
            ))}
          </SectionCard>

          <SectionCard title="Invite a helper" icon={{ ios: 'person.2.fill', android: 'group' }} tone="teal">
            <BodyText>
              Give your mother, partner or helper a private code so they can follow today’s care checklist. Only
              people with the code can see it.
            </BodyText>
            <TextInput label="Helper’s name" value={caregiverName} onChangeText={setCaregiverName} />
            <TextInput label="Phone (optional)" keyboardType="phone-pad" value={caregiverPhone} onChangeText={setCaregiverPhone} />
            <Button
              title="Create code"
              loading={loading}
              disabled={!caregiverName.trim()}
              onPress={() => void inviteCaregiver()}
            />
            {invites.map((invite, index) => (
              <ListRow
                key={invite.id}
                icon={{ ios: 'key.fill', android: 'key' }}
                tone="teal"
                title={invite.caregiver_name}
                subtitle={`Code ${invite.invite_code}`}
                last={index === invites.length - 1}
              />
            ))}
            <Button title="I have a code (helper view)" variant="ghost" onPress={() => router.push('/caregiver')} />
          </SectionCard>

          <Button title="Open Baby Care (vaccines and visits)" variant="outline" onPress={() => router.push('/baby-care')} />
        </>
      )}

      <StatusMessage kind="success" message={message} />
      <StatusMessage kind="danger" message={error} />
      <InfoNote>{t(lang, 'omugwo.educational')}</InfoNote>
    </Screen>
  );
}

const MOOD_CHOICES = [
  { value: 1, label: 'Very low' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
] as const;

const ANXIETY_CHOICES = [
  { value: 1, label: 'Not at all' },
  { value: 2, label: 'A little' },
  { value: 3, label: 'Some' },
  { value: 4, label: 'A lot' },
  { value: 5, label: 'Very much' },
] as const;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1, paddingHorizontal: spacing.sm },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: brand.ink, marginTop: 4 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden', alignSelf: 'center' },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#F5C9D5' },
});
