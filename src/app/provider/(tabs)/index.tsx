import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { isToday, parseISO } from 'date-fns';

import {
  AppointmentRow,
  Avatar,
  GlanceTile,
  IconButton,
  Panel,
  QuickAction,
  SectionHeader,
} from '@/components/doctors/dashboard';
import { EmptyState, Icon, InfoNote, LoadingState, Screen, StatusMessage } from '@/components/ui';
import { brand, cardShadow, tones } from '@/constants/theme';
import { useMyConversations } from '@/features/chat/useChatMessages';
import { setupIssues, useBookingBuckets, useProviderDashboard } from '@/features/doctors/useProviderDashboard';
import { useProviderNotifications } from '@/features/notifications/useNotifications';
import { useProviderEarnings } from '@/features/payouts/useProviderEarnings';
import { formatNaira } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function specialtyLine(specialty: string | null | undefined) {
  if (!specialty) return 'Maternal & Child Health Specialist';
  if (/^ob\s*\/?\s*gyn$/i.test(specialty.trim())) return 'Maternal & Child Health Specialist';
  return specialty;
}

export default function ProviderHome() {
  const router = useRouter();
  const profileName = useAuthStore((s) => s.profile?.full_name);
  const { data, isLoading, isRefetching, error, refetch } = useProviderDashboard();
  const { data: conversations = [] } = useMyConversations();
  const { requests, awaitingPayment, upcoming, needsOutcome } = useBookingBuckets(data?.bookings);
  const { data: earnings, refetch: refetchEarnings } = useProviderEarnings();
  const { unreadCount: unreadNotifications } = useProviderNotifications();
  const pendingRefunds = earnings?.refunds.filter((r) => r.status === 'requested').length ?? 0;

  const provider = data?.provider;
  const name = provider?.full_name ?? profileName ?? 'Doctor';
  const displayName = /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`;
  const unread = conversations.reduce((sum, c) => sum + c.unread_count, 0);
  const today = [...needsOutcome, ...upcoming].filter((b) => isToday(parseISO(b.scheduled_at)));
  const issues = setupIssues(data);
  const confirmed = [...upcoming, ...awaitingPayment].sort(
    (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
  );
  const accepting = !!provider?.is_bookable;

  return (
    <Screen
      refreshing={isRefetching}
      onRefresh={() => {
        void refetch();
        void refetchEarnings();
      }}
      style={styles.page}
      contentStyle={styles.content}
    >
      <View style={styles.header}>
        <Avatar name={name} size={48} tone="rose" />
        <View style={styles.flex}>
          <RNText style={styles.greeting}>{greeting()}</RNText>
          <RNText style={styles.name} numberOfLines={1}>
            {displayName}
          </RNText>
          <RNText style={styles.specialty} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
            {specialtyLine(provider?.specialty)}
          </RNText>
          {provider ? (
            <View style={[styles.statusPill, !accepting && styles.statusPillOff]}>
              <View style={[styles.statusDot, !accepting && styles.statusDotOff]} />
              <RNText style={[styles.statusText, !accepting && styles.statusTextOff]}>
                {accepting ? 'Online – Accepting bookings' : 'Bookings paused'}
              </RNText>
            </View>
          ) : null}
        </View>
        <IconButton
          icon={{ ios: 'bell', android: 'notifications' }}
          label={
            unreadNotifications
              ? `Notifications, ${unreadNotifications} unread`
              : 'Notifications'
          }
          badge={unreadNotifications}
          size={38}
          onPress={() => router.push('/provider/notifications')}
        />
        <IconButton
          icon={{ ios: 'calendar', android: 'calendar_today' }}
          label="Open schedule"
          size={38}
          onPress={() => router.push('/provider/schedule')}
        />
      </View>

      <LinearGradient
        colors={['#8E1840', '#6A1232']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroArt} pointerEvents="none">
          <View style={styles.heroGlow} />
          <Icon name={{ ios: 'stethoscope', android: 'stethoscope' }} color="rgba(255,214,224,0.42)" size={78} />
        </View>
        <View style={styles.heroCopy}>
          <View style={styles.heroAccent} />
          <View style={styles.flex}>
            <RNText style={styles.heroEyebrow}>Doctor Dashboard</RNText>
            <RNText style={styles.heroTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.86}>
              Manage Patients & Appointments
            </RNText>
            <RNText style={styles.heroSub}>
              Consultations, bookings, messages and patient care in one place.
            </RNText>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.quickRow}>
        <QuickAction
          label={'New\nAppointment'}
          icon={{ ios: 'calendar.badge.plus', android: 'event' }}
          onPress={() => router.push('/provider/schedule')}
        />
        <QuickAction
          label={'My\nPatients'}
          icon={{ ios: 'person.2', android: 'group' }}
          onPress={() => router.push('/provider/patients')}
        />
        <QuickAction
          label="Messages"
          icon={{ ios: 'bubble.left', android: 'chat_bubble' }}
          onPress={() => router.push('/provider/messages')}
        />
      </View>

      <StatusMessage kind="danger" message={error instanceof Error ? error.message : null} />

      {isLoading ? (
        <LoadingState label="Loading your dashboard…" />
      ) : !provider ? (
        <EmptyState
          icon={{ ios: 'person.crop.circle.badge.exclamationmark', android: 'person_off' }}
          title="No doctor profile"
          description="This account is not linked to a doctor profile yet. Ask your Nneka administrator to link it."
        />
      ) : (
        <>
          {issues.length ? (
            <InfoNote kind="warning" title="Finish your setup">
              {`Mothers can't book you until you ${issues.join(', ')}.`}
            </InfoNote>
          ) : null}

          {needsOutcome.length ? (
            <Pressable
              onPress={() => router.push('/provider/schedule')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionNote, pressed && styles.pressed]}
            >
              <Icon name={{ ios: 'checklist', android: 'checklist' }} color={brand.burgundy} size={18} />
              <RNText style={styles.actionNoteText}>
                {`${needsOutcome.length} visit${needsOutcome.length === 1 ? '' : 's'} to confirm`}
              </RNText>
            </Pressable>
          ) : null}

          {pendingRefunds > 0 ? (
            <Pressable
              onPress={() => router.push('/provider/earnings')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionNote, pressed && styles.pressed]}
            >
              <Icon name={{ ios: 'arrow.uturn.backward', android: 'undo' }} color={brand.burgundy} size={18} />
              <RNText style={styles.actionNoteText}>
                {`${pendingRefunds} refund request${pendingRefunds === 1 ? '' : 's'} to review`}
              </RNText>
            </Pressable>
          ) : null}

          {requests.length > 0 ? (
            <View style={styles.incomingWrap}>
              <View style={styles.incomingHeader}>
                <View style={styles.incomingTitleRow}>
                  <RNText style={styles.incomingTitle}>Incoming Appointments</RNText>
                  <View style={styles.incomingBadge}>
                    <RNText style={styles.incomingBadgeText}>{requests.length}</RNText>
                  </View>
                </View>
                <Pressable onPress={() => router.push('/provider/schedule')} hitSlop={8} accessibilityRole="button">
                  <RNText style={styles.incomingAction}>Review</RNText>
                </Pressable>
              </View>
              <Panel>
                {requests.slice(0, 3).map((b, i, all) => (
                  <AppointmentRow
                    key={b.id}
                    booking={b}
                    last={i === all.length - 1}
                    onPress={() => router.push('/provider/schedule')}
                    right={
                      <View style={styles.pendingPill}>
                        <RNText style={styles.pendingPillText}>Pending</RNText>
                      </View>
                    }
                  />
                ))}
              </Panel>
            </View>
          ) : null}

          <SectionHeader
            title="Today at a Glance"
            action="View Schedule"
            onAction={() => router.push('/provider/schedule')}
          />
          <View style={styles.grid}>
            <GlanceTile
              label="Appointments Today"
              value={today.length}
              icon={{ ios: 'calendar', android: 'calendar_today' }}
              background="#FFF4E4"
              iconColor="#C47A12"
              onPress={() => router.push('/provider/schedule')}
            />
            <GlanceTile
              label="Upcoming"
              value={confirmed.length}
              icon={{ ios: 'clock', android: 'schedule' }}
              background="#F3EEF8"
              iconColor="#7A4E9A"
              onPress={() => router.push('/provider/schedule')}
            />
          </View>
          <View style={styles.grid}>
            <GlanceTile
              label="Total Patients"
              value={data.connections.length}
              icon={{ ios: 'person.2', android: 'group' }}
              background="#FDE8EE"
              iconColor="#C2325A"
              onPress={() => router.push('/provider/patients')}
            />
            <GlanceTile
              label="Unread Messages"
              value={unread}
              icon={{ ios: 'bubble.left', android: 'chat_bubble' }}
              background="#E7F6EE"
              iconColor="#2A8A62"
              onPress={() => router.push('/provider/messages')}
            />
          </View>
          <View style={styles.grid}>
            <GlanceTile
              label="Earnings Balance"
              value={formatNaira(earnings?.wallet?.balance_kobo ?? 0)}
              icon={{ ios: 'creditcard', android: 'account_balance_wallet' }}
              background="#EAF1FB"
              iconColor="#2F5E9E"
              onPress={() => router.push('/provider/earnings')}
            />
            <GlanceTile
              label="Refund Requests"
              value={pendingRefunds}
              icon={{ ios: 'arrow.uturn.backward', android: 'undo' }}
              background="#FCEFD6"
              iconColor="#A8650F"
              onPress={() => router.push('/provider/earnings')}
            />
          </View>

          <SectionHeader
            title="Next Appointments"
            action="View All"
            onAction={() => router.push('/provider/schedule')}
          />
          {confirmed.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Icon name={{ ios: 'calendar', android: 'calendar_today' }} color={brand.burgundy} size={22} />
              </View>
              <RNText style={styles.emptyTitle}>No appointments scheduled</RNText>
              <RNText style={styles.emptyCopy}>Your upcoming appointments will appear here.</RNText>
              <Pressable
                onPress={() => router.push('/provider/schedule')}
                accessibilityRole="button"
                accessibilityLabel="Add appointment"
                style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
              >
                <RNText style={styles.addBtnText}>+ Add Appointment</RNText>
              </Pressable>
            </View>
          ) : (
            <Panel>
              {confirmed.slice(0, 4).map((b, i, all) => (
                <AppointmentRow
                  key={b.id}
                  booking={b}
                  last={i === all.length - 1}
                  onPress={b.conversation_id ? () => router.push(`/chat/${b.conversation_id}`) : undefined}
                />
              ))}
            </Panel>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: '#FDF6F7' },
  content: { gap: 10, paddingTop: 4, paddingBottom: 18 },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 0 },
  greeting: { fontSize: 12.5, fontWeight: '600', color: brand.muted },
  name: { fontSize: 20, lineHeight: 24, fontWeight: '800', color: brand.burgundyDeep, letterSpacing: -0.3 },
  specialty: { fontSize: 11.5, lineHeight: 15, fontWeight: '500', color: brand.muted, marginTop: 1 },
  statusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    backgroundColor: '#E5F6EA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusPillOff: { backgroundColor: '#FFF4E4' },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#2F9E57' },
  statusDotOff: { backgroundColor: '#C47A12' },
  statusText: { fontSize: 11, fontWeight: '700', color: '#2F9E57' },
  statusTextOff: { color: '#C47A12' },
  hero: { borderRadius: 20, paddingVertical: 14, paddingHorizontal: 14, overflow: 'hidden' },
  heroArt: { position: 'absolute', right: 6, bottom: 4, alignItems: 'center', justifyContent: 'center' },
  heroGlow: {
    position: 'absolute',
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroCopy: { flexDirection: 'row', gap: 10, paddingRight: 72 },
  heroAccent: { width: 3, borderRadius: 2, backgroundColor: '#E8C9A8', marginTop: 3, marginBottom: 3 },
  heroEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.78)',
  },
  heroTitle: { fontSize: 18, lineHeight: 23, fontWeight: '800', color: brand.white, marginTop: 3 },
  heroSub: { fontSize: 12.5, lineHeight: 17, fontWeight: '500', color: 'rgba(255,255,255,0.88)', marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: 10 },
  grid: { flexDirection: 'row', gap: 10 },
  actionNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDE8EE',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actionNoteText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: brand.burgundyDeep },
  incomingWrap: { gap: 8 },
  incomingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  incomingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  incomingTitle: { fontSize: 17, fontWeight: '800', color: brand.burgundyDeep },
  incomingBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 7,
    borderRadius: 11,
    backgroundColor: tones.danger.fg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomingBadgeText: { fontSize: 12, fontWeight: '800', color: brand.white },
  incomingAction: { fontSize: 14, fontWeight: '700', color: brand.burgundy },
  pendingPill: {
    backgroundColor: tones.amber.bg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pendingPillText: { fontSize: 11.5, fontWeight: '800', color: tones.amber.fg },
  emptyCard: {
    backgroundColor: brand.white,
    borderRadius: 22,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    ...cardShadow,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FDE8EE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: brand.burgundyDeep, textAlign: 'center' },
  emptyCopy: { fontSize: 13, lineHeight: 18, color: brand.muted, textAlign: 'center', marginTop: 4 },
  addBtn: {
    marginTop: 12,
    backgroundColor: brand.burgundy,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  addBtnText: { fontSize: 14, fontWeight: '800', color: brand.white },
});
