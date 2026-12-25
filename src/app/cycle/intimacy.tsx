/**
 * Private sexual-activity log. Opt-in, encrypted server-side, RPC-only access,
 * never shown in notifications, deletable at any time. Used only for
 * pregnancy-awareness guidance — never to label "safe" days.
 */

import { useCallback, useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';

import {
  Body,
  Bullets,
  Chip,
  CycleHeader,
  Disclaimer,
  ErrorText,
  InsightCard,
  Panel,
  SectionTitle,
  cycleStyles,
} from '@/components/cycle/CycleUI';
import { appAlert, Badge, Button, DateField, HeroBanner, LoadingState, Screen, Text, TextInput } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import {
  deleteAllSexualActivity,
  deleteSexualActivity,
  logSexualActivity,
  upsertMenstrualProfile,
} from '@/features/cycle/api';
import { useCycleSnapshot, useCycleUserId, useInvalidateCycle, useSexualActivity } from '@/features/cycle/hooks';
import { keyToDisplayDate } from '@/lib/cycle/dates';
import { assessPregnancyAwareness, type SexualActivityDetails } from '@/lib/cycle/pregnancyAwareness';
import { unlockSensitive } from '@/lib/cycle/privacyLock';

type Protection = NonNullable<SexualActivityDetails['protection']>;

const PROTECTION: { value: Protection; label: string }[] = [
  { value: 'protected', label: 'Protected' },
  { value: 'unprotected', label: 'Unprotected' },
  { value: 'unsure', label: 'Not sure' },
];

const METHODS = ['Condom', 'Pill', 'Injection', 'Implant', 'Intrauterine Device (coil)', 'Withdrawal', 'None', 'Other'];

function PrivacyExplainer() {
  return (
    <Panel tone="plum">
      <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>How your privacy is protected</Text>
      <Bullets
        items={[
          'Entries are encrypted on our servers and can only be read through your signed-in account.',
          'They never appear in notifications or on your lock screen.',
          'They are not shared with your care team, caregivers or Ask Nneka.',
          'You can delete one entry or everything, at any time.',
          'They are only used to tell you when a pregnancy test is most useful.',
        ]}
      />
    </Panel>
  );
}

export default function IntimacyScreen() {
  const router = useRouter();
  const userId = useCycleUserId();
  const invalidate = useInvalidateCycle();
  const { data: s } = useCycleSnapshot();
  const enabled = !!s?.profile?.sexual_log_enabled;

  const [unlocked, setUnlocked] = useState(false);
  const [lockChecked, setLockChecked] = useState(false);
  const entries = useSexualActivity(enabled && unlocked);

  const [date, setDate] = useState('');
  const [protection, setProtection] = useState<Protection | null>(null);
  const [method, setMethod] = useState<string | null>(null);
  const [ec, setEc] = useState(false);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unlock = useCallback(async () => {
    const r = await unlockSensitive('Unlock your private log');
    setUnlocked(r.ok);
    setLockChecked(true);
  }, []);

  useEffect(() => {
    if (enabled && !lockChecked) void unlock();
  }, [enabled, lockChecked, unlock]);

  useEffect(() => {
    if (s && !date) setDate(s.today);
  }, [date, s]);

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Private log" />
        <LoadingState />
      </Screen>
    );
  }

  const setEnabled = async (on: boolean) => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      if (!on) {
        await deleteAllSexualActivity();
      }
      await upsertMenstrualProfile(userId, { sexual_log_enabled: on });
      setUnlocked(on);
      setLockChecked(on);
      await invalidate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    } finally {
      setBusy(false);
    }
  };

  if (!enabled) {
    return (
      <Screen contentStyle={cycleStyles.content}>
        <CycleHeader title="Private log" />
        <HeroBanner
          tone="blush"
          eyebrow="Optional · off unless you turn it on"
          title="A private, encrypted log"
          subtitle="Logging intimacy can help Nneka tell you when a pregnancy test would be most accurate, and when emergency contraception information may be relevant."
          icon={{ ios: 'lock.fill', android: 'lock' }}
        />
        <ErrorText message={error} />
        <PrivacyExplainer />
        <Button title="Turn on private log" loading={busy} onPress={() => void setEnabled(true)} />
        <Disclaimer>
          No day of the cycle is &quot;safe&quot;. Calendar estimates are not contraception.
        </Disclaimer>
      </Screen>
    );
  }

  if (!unlocked) {
    return (
      <Screen contentStyle={cycleStyles.content}>
        <CycleHeader title="Private log" />
        <HeroBanner
          eyebrow="Locked"
          title="Unlock to view"
          subtitle="Use Face ID, fingerprint or your device passcode to view this log."
          icon={{ ios: 'lock.fill', android: 'lock' }}
        />
        <Button title="Unlock" onPress={() => void unlock()} />
      </Screen>
    );
  }

  const list = entries.data ?? [];
  const awareness = assessPregnancyAwareness({
    entries: list,
    lastPeriodStart: s.latestPeriod?.start_date ?? null,
    prediction: s.prediction,
    today: s.today,
  });

  const save = async () => {
    if (!date || date > s.today) {
      setError('Choose today or a past date.');
      return;
    }
    if (!protection) {
      setError('Choose whether protection was used.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await logSexualActivity(date, {
        protection,
        condom_used: method === 'Condom' ? true : undefined,
        contraception_method: method,
        emergency_contraception: ec || undefined,
        notes: notes.trim() || null,
      });
      setProtection(null);
      setMethod(null);
      setEc(false);
      setNotes('');
      await invalidate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  const removeOne = (id: string) =>
    appAlert('Delete entry?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteSexualActivity(id);
          await invalidate();
        },
      },
    ]);

  const removeAll = () =>
    appAlert('Delete all entries?', 'Every entry in your private log will be permanently deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete all',
        style: 'destructive',
        onPress: async () => {
          await deleteAllSexualActivity();
          await invalidate();
        },
      },
    ]);

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Private log" />
      <HeroBanner
        eyebrow="Only you can see this"
        title="Your private log"
        subtitle="Encrypted and never shown in notifications. Helps estimate when a pregnancy test is most useful."
        icon={{ ios: 'lock.fill', android: 'lock' }}
      >
        <Badge onDark label={`${entries.data?.length ?? 0} entries`} icon={{ ios: 'list.bullet', android: 'list' }} />
      </HeroBanner>
      <ErrorText message={error} />

      {awareness.unprotectedSinceLastPeriod ? (
        <Panel tone="blush">
          <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>Pregnancy awareness</Text>
          {awareness.suggestedTestDate ? (
            <Body>
              If your period does not come, a home pregnancy test is most reliable from{' '}
              {format(keyToDisplayDate(awareness.suggestedTestDate), 'EEEE d MMMM')} (estimated).
            </Body>
          ) : null}
          {awareness.withinEmergencyContraceptionWindow ? (
            <Body>
              Unprotected sex was within the last 5 days. If you do not want to be pregnant, emergency contraception
              may help — a pharmacist or clinic can advise. The sooner, the better.
            </Body>
          ) : null}
          <Button title="Read: when to take a test" variant="outline" onPress={() => router.push('/cycle/learn/when-to-take-a-pregnancy-test')} />
        </Panel>
      ) : (
        <InsightCard
          title="Pregnancy is possible on any day"
          body="Even outside the estimated fertile window. Calendar estimates are not a method of contraception."
          icon="info.circle"
          androidIcon="info"
        />
      )}

      <SectionTitle icon={{ ios: 'plus.circle.fill', android: 'add_circle' }} tone="plum">Add an entry</SectionTitle>
      <Panel>
        <DateField value={date} onChange={setDate} maximumDate={new Date()} accessibilityLabel="Date" />
        <Text style={cycleStyles.label}>Protection</Text>
        <View style={cycleStyles.wrap}>
          {PROTECTION.map((p) => (
            <Chip key={p.value} label={p.label} selected={protection === p.value} onPress={() => setProtection(p.value)} />
          ))}
        </View>
        <Text style={cycleStyles.label}>Contraception method (optional)</Text>
        <View style={cycleStyles.wrap}>
          {METHODS.map((m) => (
            <Chip key={m} label={m} selected={method === m} onPress={() => setMethod(method === m ? null : m)} />
          ))}
        </View>
        <View style={[cycleStyles.row, { justifyContent: 'space-between' }]}>
          <Text style={cycleStyles.label}>Emergency contraception taken</Text>
          <Switch value={ec} onValueChange={setEc} trackColor={{ true: C.plum }} />
        </View>
        <TextInput label="Private note (optional)" value={notes} onChangeText={setNotes} maxLength={1000} multiline />
        <Button title="Save privately" loading={busy} onPress={() => void save()} />
      </Panel>

      <SectionTitle icon={{ ios: 'list.bullet', android: 'list' }} tone="plum">Entries</SectionTitle>
      {entries.isLoading ? (
        <LoadingState />
      ) : list.length ? (
        <Panel>
          {list.map((e) => (
            <View key={e.id} style={[cycleStyles.row, { justifyContent: 'space-between' }]}>
              <View style={{ flex: 1 }}>
                <Text style={cycleStyles.label}>{format(keyToDisplayDate(e.activity_date), 'EEE d MMM yyyy')}</Text>
                <Text style={cycleStyles.muted}>
                  {PROTECTION.find((p) => p.value === e.details.protection)?.label ?? 'Not recorded'}
                  {e.details.contraception_method ? ` · ${e.details.contraception_method}` : ''}
                  {e.details.emergency_contraception ? ' · EC taken' : ''}
                </Text>
              </View>
              <Button title="Delete" variant="ghost" onPress={() => removeOne(e.id)} />
            </View>
          ))}
        </Panel>
      ) : (
        <Panel>
          <Body>No entries yet.</Body>
        </Panel>
      )}

      <PrivacyExplainer />
      {list.length ? <Button title="Delete all entries" variant="danger" onPress={removeAll} /> : null}
      <Button
        title="Turn off and delete private log"
        variant="ghost"
        onPress={() =>
          appAlert('Turn off private log?', 'All entries will be permanently deleted.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Turn off', style: 'destructive', onPress: () => void setEnabled(false) },
          ])
        }
      />
      <Disclaimer>
        No day of the cycle is &quot;safe&quot;. Calendar estimates are not contraception.
      </Disclaimer>
    </Screen>
  );
}
