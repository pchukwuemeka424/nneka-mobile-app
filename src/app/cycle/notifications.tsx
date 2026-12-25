/**
 * Cycle notifications feed: health alerts, today's cycle update,
 * log reminders, and upcoming scheduled notifications.
 * Preferences live separately in /cycle/settings.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { format } from 'date-fns';

import {
  Body,
  CycleHeader,
  Panel,
  SectionTitle,
  cycleStyles,
} from '@/components/cycle/CycleUI';
import { SafetyBanner } from '@/components/cycle/SafetyBanner';
import { Badge, Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { useCycleSnapshot } from '@/features/cycle/hooks';
import { buildDailyCycleSummary } from '@/lib/cycle/dailySummary';
import {
  REMINDER_CATEGORY_LABELS,
  planCycleReminders,
  type ReminderCategory,
} from '@/lib/cycle/reminders';

function formatWhen(date: Date): string {
  return format(date, 'EEE, d MMM · HH:mm');
}

export default function CycleNotificationsScreen() {
  const router = useRouter();
  const { data: s } = useCycleSnapshot();

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Notifications" />
        <LoadingState label="Loading your updates…" />
      </Screen>
    );
  }

  const go = (href: Href) => () => router.push(href);
  const loggedToday = s.recentDayLogs.some((l) => l.log_date === s.today);
  const loggedDates = new Set(s.recentDayLogs.map((l) => l.log_date));

  const latestPeriodEnd =
    s.latestPeriod?.start_date === s.prediction?.basedOnCycleStart
      ? s.latestPeriod?.end_date ?? null
      : null;

  const dailySummary = s.prediction
    ? buildDailyCycleSummary({
        prediction: s.prediction,
        date: s.today,
        latestPeriodEnd,
      })
    : null;

  const upcoming = s.prediction
    ? planCycleReminders({
        prediction: s.prediction,
        today: s.today,
        prefs: {
          enabled: s.prefs?.cycle_reminders ?? true,
          mode: s.prefs?.cycle_mode ?? 'daily_summary',
          categories:
            s.prefs?.cycle_categories ??
            (Object.keys(REMINDER_CATEGORY_LABELS) as ReminderCategory[]),
          quietHoursStart: s.prefs?.quiet_hours_start ?? null,
          quietHoursEnd: s.prefs?.quiet_hours_end ?? null,
          pausedUntil: s.prefs?.paused_until ?? null,
          sendTime: s.prefs?.preferred_send_time?.slice(0, 5) ?? '08:00',
          showSensitivePreviews: s.prefs?.show_sensitive_previews ?? false,
          timezone: s.prefs?.timezone ?? s.timezone,
        },
        periodInProgressSince: s.periodInProgress ? s.latestPeriod?.start_date : null,
        recurringPmsLabels: s.pms.recurring.map((r) => r.label),
        loggedDates,
        latestPeriodEnd,
      }).slice(0, 7)
    : [];

  const hasSafetyAlert = s.safety.level !== 'none';

  return (
    <Screen contentStyle={cycleStyles.content}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <CycleHeader title="Notifications" />
        </View>
        <Pressable
          onPress={go('/cycle/settings')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Notification settings"
          style={({ pressed }) => [styles.settingsBtn, pressed && styles.pressed]}
        >
          <SymbolView
            name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
            tintColor={C.ink}
            size={20}
          />
        </Pressable>
      </View>

      <HeroBanner
        eyebrow={loggedToday ? 'Logged today' : 'Not logged today yet'}
        title={`${upcoming.length} upcoming update${upcoming.length === 1 ? '' : 's'}`}
        subtitle="Your cycle alerts, daily updates and upcoming reminders."
        icon={{ ios: 'bell.badge.fill', android: 'notifications_active' }}
      >
        {hasSafetyAlert ? <Badge onDark label="Health alert" icon={{ ios: 'exclamationmark.triangle.fill', android: 'warning' }} /> : null}
      </HeroBanner>

      {hasSafetyAlert ? (
        <View style={styles.section}>
          <SectionTitle icon={{ ios: 'exclamationmark.triangle.fill', android: 'warning' }} tone="danger">Health alerts</SectionTitle>
          <SafetyBanner result={s.safety} />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle icon={{ ios: 'sun.max.fill', android: 'wb_sunny' }} tone="amber">Today</SectionTitle>
        {dailySummary ? (
          <Pressable
            onPress={go(loggedToday ? '/cycle/body-week' : (`/cycle/day/${s.today}` as Href))}
            accessibilityRole="button"
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Panel tone="blush">
              <View style={styles.cardHeader}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>CYCLE UPDATE</Text>
                </View>
                <Text style={styles.timeText}>Today</Text>
              </View>
              <Text style={styles.cardTitle}>{dailySummary.title}</Text>
              <Body>{dailySummary.body}</Body>
            </Panel>
          </Pressable>
        ) : (
          <Panel>
            <Text style={styles.cardTitle}>Set up Cycle Intelligence</Text>
            <Body>
              Add your last period to start receiving daily cycle updates, countdowns and tips.
            </Body>
            <Button title="Set up now" onPress={go('/cycle/setup')} />
          </Panel>
        )}

        {!loggedToday && s.prediction ? (
          <Pressable
            onPress={go(`/cycle/day/${s.today}` as Href)}
            accessibilityRole="button"
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Panel>
              <View style={styles.cardHeader}>
                <View style={[styles.badge, styles.badgeNeutral]}>
                  <Text style={[styles.badgeText, styles.badgeTextNeutral]}>DAILY LOG</Text>
                </View>
                <Text style={styles.timeText}>Reminder</Text>
              </View>
              <Text style={styles.cardTitle}>Log how you feel today</Text>
              <Body>
                Add your period status, flow, mood or symptoms so Nneka can keep your predictions
                and tips accurate.
              </Body>
            </Panel>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle icon={{ ios: 'calendar.badge.clock', android: 'event_upcoming' }} tone="teal">Upcoming updates</SectionTitle>
        {upcoming.length > 0 ? (
          upcoming.map((item) => (
            <Pressable
              key={item.key}
              onPress={go((item.href || '/cycle') as Href)}
              accessibilityRole="button"
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Panel>
                <View style={styles.cardHeader}>
                  <Text style={styles.timeText}>{formatWhen(item.fireAt)}</Text>
                </View>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Body>{item.body}</Body>
              </Panel>
            </Pressable>
          ))
        ) : (
          <Panel>
            <Text style={styles.cardTitle}>No upcoming updates scheduled</Text>
            <Body>
              Your cycle reminders are currently paused or turned off. You can turn them back on
              anytime in settings.
            </Body>
            <Button title="Manage notification settings" variant="outline" onPress={go('/cycle/settings')} />
          </Panel>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.sm,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: C.periodSoft,
  },
  badgeNeutral: {
    backgroundColor: C.plumSoft,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: C.burgundy,
  },
  badgeTextNeutral: {
    color: C.plum,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.muted,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    color: C.ink,
  },
  pressed: {
    opacity: 0.85,
  },
});
