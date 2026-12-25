/**
 * Cycle settings: profile, notification preferences (mode, categories, quiet
 * hours, pause, lock-screen privacy), Ask Nneka consent, push registration,
 * and data rights (export / delete).
 */

import { useEffect, useState } from 'react';
import { Share, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { addDays, format } from 'date-fns';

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
import { appAlert, Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import {
  deleteCycleData,
  exportCycleData,
  updateCycleNotificationPreferences,
  upsertMenstrualProfile,
  type CycleNotificationPatch,
} from '@/features/cycle/api';
import { useCycleSnapshot, useCycleUserId, useInvalidateCycle } from '@/features/cycle/hooks';
import { syncReminders } from '@/features/cycle/sync';
import { deviceTimeZone } from '@/lib/cycle/dates';
import { IMPORTANT_CATEGORIES, REMINDER_CATEGORY_LABELS, type ReminderCategory } from '@/lib/cycle/reminders';
import { registerForServerPush, serverPushActiveForDevice, unregisterServerPush } from '@/lib/notifications/push';
import type { CycleNotificationMode } from '@/types/database';

const MODES: { value: CycleNotificationMode; label: string; hint: string }[] = [
  {
    value: 'daily_summary',
    label: 'Daily update',
    hint: 'Each morning: countdowns, delays and a self-care tip, plus an evening log reminder if you have not logged.',
  },
  { value: 'important_only', label: 'Important only', hint: 'Period, late-period and health alerts.' },
  { value: 'phase_based', label: 'Phase based', hint: 'Plus a few tips as each phase begins.' },
  { value: 'daily_tips', label: 'Daily tips', hint: 'A short tip most days, at your chosen time.' },
];

const QUIET: { label: string; start: string | null; end: string | null }[] = [
  { label: 'Off', start: null, end: null },
  { label: '21:00–08:00', start: '21:00', end: '08:00' },
  { label: '22:00–07:00', start: '22:00', end: '07:00' },
  { label: '23:00–06:00', start: '23:00', end: '06:00' },
];

const SEND_TIMES = ['07:00', '08:00', '09:00', '12:00', '18:00', '20:00'];

const ALL_CATEGORIES = Object.keys(REMINDER_CATEGORY_LABELS) as ReminderCategory[];

function Row({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={[cycleStyles.row, { justifyContent: 'space-between' }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={cycleStyles.label}>{label}</Text>
        {hint ? <Text style={cycleStyles.muted}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.plum }} accessibilityLabel={label} />
    </View>
  );
}

export default function CycleSettingsScreen() {
  const router = useRouter();
  const userId = useCycleUserId();
  const invalidate = useInvalidateCycle();
  const { data: s } = useCycleSnapshot();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pushOn, setPushOn] = useState(false);

  useEffect(() => {
    void serverPushActiveForDevice().then(setPushOn);
  }, []);

  if (!s || !userId) {
    return (
      <Screen>
        <CycleHeader title="Cycle settings" />
        <LoadingState />
      </Screen>
    );
  }

  const prefs = s.prefs;
  const categories = new Set(prefs?.cycle_categories ?? ALL_CATEGORIES);
  const pausedUntil = prefs?.paused_until ? new Date(prefs.paused_until) : null;
  const paused = !!pausedUntil && pausedUntil > new Date();
  const quiet = QUIET.find((q) => q.start === (prefs?.quiet_hours_start?.slice(0, 5) ?? null)) ?? QUIET[0]!;

  const run = async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      await invalidate();
      if (success) setNotice(success);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const patchPrefs = (patch: CycleNotificationPatch) =>
    run(() => updateCycleNotificationPreferences(userId, { timezone: deviceTimeZone(), ...patch }));

  const toggleCategory = (c: ReminderCategory) => {
    const next = new Set(categories);
    if (next.has(c)) next.delete(c);
    else next.add(c);
    void patchPrefs({ cycle_categories: Array.from(next) });
  };

  const togglePush = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (on) {
        const r = await registerForServerPush();
        if (r.status === 'registered') {
          setPushOn(true);
          setNotice('Smart notifications are on for this device.');
        } else if (r.status === 'permission_denied') {
          setError('Notifications are blocked. Allow them in your phone settings.');
        } else if (r.status === 'missing_project_id') {
          setError('Smart notifications are not available in this build yet. On-device reminders will keep working.');
        } else if (r.status === 'error') {
          setError(r.message);
        } else {
          setError('Not supported on this device.');
        }
      } else {
        await unregisterServerPush();
        setPushOn(false);
      }
      await invalidate();
      if (s) await syncReminders(s, true);
    } finally {
      setBusy(false);
    }
  };

  const doExport = () =>
    run(async () => {
      const data = await exportCycleData();
      await Share.share({
        title: 'My Nneka cycle data',
        message: JSON.stringify(data, null, 2),
      });
    });

  const doDelete = () =>
    appAlert(
      'Delete all cycle data?',
      'This permanently deletes your periods, daily logs, predictions, private log, check-ins and cycle profile. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () =>
            void run(async () => {
              await deleteCycleData();
              router.replace('/cycle');
            }),
        },
      ]
    );

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Cycle settings" />
      <HeroBanner
        tone="blush"
        eyebrow="You’re in control"
        title={paused ? 'Reminders paused' : prefs?.cycle_reminders === false ? 'Reminders off' : 'Reminders on'}
        subtitle="Choose what Nneka tracks, when it reminds you and what you share."
        icon={{ ios: 'gearshape.fill', android: 'settings' }}
      />
      <ErrorText message={error} />
      <SuccessText message={notice} />

      <SectionTitle icon={{ ios: 'person.crop.circle.fill', android: 'account_circle' }} tone="plum">Your cycle profile</SectionTitle>
      <Panel>
        <Body>
          Baseline cycle {s.profile?.baseline_cycle_length ?? 28} days · period {s.profile?.baseline_period_length ?? 5} days
          {s.profile?.region ? ` · ${s.profile.region === 'UK' ? 'United Kingdom' : s.profile.region === 'NG' ? 'Nigeria' : 'Other region'}` : ''}
        </Body>
        <Button title="Edit cycle profile" variant="outline" onPress={() => router.push('/cycle/setup')} />
      </Panel>

      <SectionTitle icon={{ ios: 'bell.fill', android: 'notifications' }} tone="plum">Notifications</SectionTitle>
      <Panel>
        <Row
          label="Cycle reminders"
          value={prefs?.cycle_reminders ?? true}
          onChange={(v) => void patchPrefs({ cycle_reminders: v })}
        />
        <Row
          label="Smart notifications"
          hint="Sent from Nneka so they stay up to date across devices."
          value={pushOn}
          onChange={(v) => void togglePush(v)}
        />
        <Row
          label="Show details on lock screen"
          hint="Off: notifications only say “Nneka has an update for you”."
          value={prefs?.show_sensitive_previews ?? false}
          onChange={(v) => void patchPrefs({ show_sensitive_previews: v })}
        />
      </Panel>

      <Panel>
        <Text style={cycleStyles.label}>How often</Text>
        {MODES.map((m) => (
          <Chip
            key={m.value}
            label={`${m.label} — ${m.hint}`}
            selected={(prefs?.cycle_mode ?? 'daily_summary') === m.value}
            onPress={() => void patchPrefs({ cycle_mode: m.value })}
          />
        ))}
        {(prefs?.cycle_mode ?? 'daily_summary') === 'daily_summary' &&
        !(prefs?.show_sensitive_previews ?? false) ? (
          <Body>
            Your daily update shows as “Your daily cycle update is ready” on the lock screen. Turn on “Show details on
            lock screen” to see countdowns and tips without opening Nneka.
          </Body>
        ) : null}
        <Text style={cycleStyles.label}>Preferred time</Text>
        <View style={cycleStyles.wrap}>
          {SEND_TIMES.map((t) => (
            <Chip
              key={t}
              label={t}
              selected={(prefs?.preferred_send_time?.slice(0, 5) ?? '08:00') === t}
              onPress={() => void patchPrefs({ preferred_send_time: t })}
            />
          ))}
        </View>
        <Text style={cycleStyles.label}>Quiet hours</Text>
        <View style={cycleStyles.wrap}>
          {QUIET.map((q) => (
            <Chip
              key={q.label}
              label={q.label}
              selected={quiet.label === q.label}
              onPress={() => void patchPrefs({ quiet_hours_start: q.start, quiet_hours_end: q.end })}
            />
          ))}
        </View>
        <Text style={cycleStyles.label}>
          {paused ? `Paused until ${format(pausedUntil!, 'EEE d MMM')}` : 'Pause notifications'}
        </Text>
        <View style={cycleStyles.wrap}>
          {paused ? (
            <Chip label="Resume now" selected={false} onPress={() => void patchPrefs({ paused_until: null })} />
          ) : (
            [1, 7, 30].map((d) => (
              <Chip
                key={d}
                label={d === 1 ? '1 day' : `${d} days`}
                selected={false}
                onPress={() => void patchPrefs({ paused_until: addDays(new Date(), d).toISOString() })}
              />
            ))
          )}
        </View>
      </Panel>

      <Panel>
        <Text style={cycleStyles.label}>Topics</Text>
        <Text style={cycleStyles.muted}>Turn a topic off to stop those reminders. We recommend keeping period and health alerts on.</Text>
        <View style={cycleStyles.wrap}>
          {ALL_CATEGORIES.map((c) => (
            <Chip
              key={c}
              label={REMINDER_CATEGORY_LABELS[c]}
              selected={categories.has(c)}
              accessibilityHint={IMPORTANT_CATEGORIES.has(c) ? 'Important category' : undefined}
              onPress={() => toggleCategory(c)}
            />
          ))}
        </View>
      </Panel>

      <SectionTitle icon={{ ios: 'lock.fill', android: 'lock' }} tone="plum">Privacy</SectionTitle>
      <Panel>
        <Row
          label="Let Ask Nneka use my cycle data"
          hint="Your estimated phase, cycle day and recent symptoms help personalise answers. Your private log is never used."
          value={s.profile?.ai_context_consent ?? false}
          onChange={(v) => void run(() => upsertMenstrualProfile(userId, { ai_context_consent: v }))}
        />
        <Row
          label="Private intimacy log"
          hint="Turn on or manage from the private log screen."
          value={s.profile?.sexual_log_enabled ?? false}
          onChange={() => router.push('/cycle/intimacy')}
        />
      </Panel>

      <SectionTitle icon={{ ios: 'externaldrive.fill', android: 'storage' }} tone="neutral">Your data</SectionTitle>
      <Panel>
        <Body>
          You can download a copy of all your cycle data, or delete it permanently. Your data is stored securely and
          used only to provide this service.
        </Body>
        <Button title="Export my cycle data" variant="outline" loading={busy} onPress={() => void doExport()} />
        <Button title="Delete all cycle data" variant="danger" disabled={busy} onPress={doDelete} />
      </Panel>

      <Disclaimer />
    </Screen>
  );
}
