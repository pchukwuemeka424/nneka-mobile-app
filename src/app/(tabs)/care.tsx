import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { differenceInCalendarDays, format } from 'date-fns';

import { bookingStatusLabel } from '@/components/doctors/BookingStatusBadge';
import { DoctorBookingsCard } from '@/components/doctors/DoctorBookingsCard';
import { appAlert, DateField, Text } from '@/components/ui';
import { home as C } from '@/constants/homeDesign';
import { getNigeriaFocusForWeek } from '@/content/nigeriaPregnancyFocus';
import {
  createAppointment,
  listAppointments,
  updateAppointmentStatus,
} from '@/features/appointments/api';
import { useMyConversations } from '@/features/chat/useChatMessages';
import { cancelBooking } from '@/features/doctors/api';
import { useMotherNotifications } from '@/features/notifications/useNotifications';
import { listMyRefunds, syncPaymentsAndRefunds, type BookingRefund } from '@/features/payments/api';
import { REFUND_STATUS_LABELS, refundOutcomeForCancel } from '@/features/payouts/money';
import { formatFriendlyDateTime, formatNaira } from '@/lib/format';
import { syncAllReminders } from '@/lib/notifications/reminders/sync';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { Appointment, RefundStatus } from '@/types/database';

const logoMark = require('../../../assets/images/home/logo-clear.png');
const heroMother = require('../../../assets/images/visits/hero-mother.jpg');
const clinicArt = require('../../../assets/images/visits/clinic.jpg');
const ultrasoundRoom = require('../../../assets/images/visits/ultrasound-room.jpg');
const iconDoctor = require('../../../assets/images/visits/icon-doctor.jpg');
const iconUltrasound = require('../../../assets/images/visits/icon-ultrasound.jpg');
const iconAnc = require('../../../assets/images/visits/icon-anc.jpg');

/** Layout is specified on the 470px-wide design canvas and scaled to the device. */
const SCREEN_W = Dimensions.get('window').width;
const s = (n: number) => Math.round(n * (SCREEN_W / 470) * 10) / 10;

const H_PAD = s(18);
const CARE_GAP = s(12);
const CARE_W = (SCREEN_W - H_PAD * 2 - CARE_GAP * 2) / 3;
const HERO_IMG = s(400);

const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });
const GOLD = '#C47F2F';

const PENDING_BOOKING = new Set(['requested', 'awaiting_payment', 'rejected']);

const TITLE_OPTIONS = [
  'Antenatal visit',
  'Ultrasound scan',
  'Clinic visit',
  'Lab or blood test',
  'Follow-up visit',
] as const;

function countdownLabel(iso: string) {
  const days = differenceInCalendarDays(new Date(iso), new Date());
  if (days < 0) return 'Did you go?';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

function visitDate(iso: string) {
  return format(new Date(iso), 'EEE, d MMM yyyy');
}

export default function VisitsTab() {
  const router = useRouter();
  const userId = useAuthStore((st) => st.user?.id);
  const pregnancy = usePregnancyStore((st) => st.pregnancy);
  const snapshot = usePregnancyStore((st) => st.snapshot);
  const { unreadCount: unreadNotifications } = useMotherNotifications();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refunds, setRefunds] = useState<BookingRefund[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showAllRecent, setShowAllRecent] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState<string>(TITLE_OPTIONS[0]);
  const [when, setWhen] = useState('');
  const [location, setLocation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ancPackId = getNigeriaFocusForWeek(Math.max(1, snapshot?.gestationalAgeWeeks ?? 1)).ancPackId;

  const reload = useCallback(async () => {
    if (!userId) return;
    const [list, refundList] = await Promise.all([
      listAppointments(userId),
      listMyRefunds(userId).catch(() => [] as BookingRefund[]),
    ]);
    setAppointments(list);
    setRefunds(refundList);
    return (
      list.some((a) => a.payment_status === 'pending') ||
      refundList.some((r) => r.status === 'approved' || r.status === 'processing')
    );
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      setLoadError(null);
      void reload()
        .then(async (needsSync) => {
          if (!needsSync) return;
          await syncPaymentsAndRefunds();
          await reload();
        })
        .catch((e) => setLoadError(e instanceof Error ? e.message : 'Could not load your visits.'))
        .finally(() => setInitialLoading(false));
    }, [reload])
  );

  useRealtimeTable(['appointments', 'booking_refunds'], () => {
    void reload().catch(() => undefined);
  });

  const upcoming = useMemo(
    () =>
      appointments
        .filter((a) => a.status === 'scheduled')
        .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)),
    [appointments]
  );
  const doctorBookings = useMemo(() => {
    const declinedCutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    return appointments
      .filter(
        (a) =>
          a.status === 'requested' ||
          a.status === 'awaiting_payment' ||
          (a.status === 'rejected' && new Date(a.updated_at).getTime() > declinedCutoff)
      )
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  }, [appointments]);
  const recent = useMemo(
    () =>
      appointments
        .filter((a) => !PENDING_BOOKING.has(a.status))
        .filter((a) => a.status !== 'scheduled')
        .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at)),
    [appointments]
  );
  const refundByAppointment = useMemo(
    () => new Map(refunds.map((r) => [r.appointment_id, r])),
    [refunds]
  );
  const conversations = useMyConversations(appointments.some((a) => a.provider_id));
  const next = upcoming[0];
  const recentShown = showAllRecent ? recent : recent.slice(0, 1);

  const openSheet = (preset: string = TITLE_OPTIONS[0]) => {
    setTitle(preset);
    setWhen('');
    setLocation('');
    setFormError(null);
    setSheetOpen(true);
  };

  const addAppointment = async () => {
    if (!userId || !pregnancy?.id) {
      setFormError('Set up your pregnancy first.');
      return;
    }
    if (!when.trim()) {
      setFormError('Choose the date and time of the visit.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const created = await createAppointment({
        userId,
        pregnancyId: pregnancy.id,
        title,
        scheduledAt: new Date(when).toISOString(),
        location,
      });
      void syncAllReminders(userId, { prompt: true });
      setSheetOpen(false);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save the visit.');
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (item: Appointment, status: 'completed' | 'cancelled') => {
    try {
      await updateAppointmentStatus(item.id, status);
      if (userId) void syncAllReminders(userId);
      await reload();
    } catch (e) {
      appAlert('Could not update', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const showDetails = (item: Appointment) => {
    const body = [formatFriendlyDateTime(item.scheduled_at), item.location].filter(Boolean).join('\n');
    if (item.status !== 'scheduled') {
      const refund = refundByAppointment.get(item.id);
      const refundLine = refund
        ? `\n${REFUND_STATUS_LABELS[refund.status]} · ${formatNaira(refund.amount_kobo)}${
            refund.status === 'failed' ? '\nPlease contact support about this refund.' : ''
          }`
        : '';
      appAlert(item.title, `${body}\n\n${bookingStatusLabel(item.status)}${refundLine}`);
      return;
    }
    if (item.provider_id) {
      const conversationId = conversations.data?.find((c) => c.provider_id === item.provider_id)?.id;
      appAlert(item.title, `${body}\n\nPaid and confirmed.`, [
        ...(conversationId
          ? [{ text: 'Message doctor', onPress: () => router.push(`/chat/${conversationId}`) }]
          : []),
        {
          text: 'Cancel booking',
          style: 'destructive',
          onPress: () => {
            const outcome = refundOutcomeForCancel(item, 'patient');
            const policyLine =
              outcome === 'auto'
                ? `You'll get a full refund of ${formatNaira(item.price_kobo)} to your original payment method.`
                : outcome === 'review'
                  ? `This visit is less than 24 hours away, so your refund of ${formatNaira(item.price_kobo)} will be sent to the doctor to approve.`
                  : '';
            appAlert(
              'Cancel this booking?',
              `${item.title} on ${formatFriendlyDateTime(item.scheduled_at)}.${policyLine ? `\n\n${policyLine}` : ''}`,
              [
                { text: 'Keep booking', style: 'cancel' },
                {
                  text: outcome === 'review' ? 'Cancel & request refund' : 'Cancel booking',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      const { refund } = await cancelBooking(item.id);
                      if (userId) void syncAllReminders(userId);
                      await reload();
                      if (refund) {
                        appAlert(
                          'Booking cancelled',
                          refund.status === 'requested'
                            ? 'Your refund request was sent to the doctor. We will notify you here once they decide.'
                            : refund.status === 'failed'
                              ? 'Your refund could not be sent automatically. Please contact support.'
                              : `Your refund of ${formatNaira(refund.amount_kobo)} is on its way. Card refunds can take a few working days to appear.`,
                          undefined,
                          { tone: refund.status === 'failed' ? undefined : 'success' }
                        );
                      }
                    } catch (e) {
                      appAlert('Could not cancel', e instanceof Error ? e.message : 'Please try again.');
                    }
                  },
                },
              ]
            );
          },
        },
        { text: 'Close', style: 'cancel' },
      ]);
      return;
    }
    appAlert(item.title, body, [
      { text: 'I went', onPress: () => void setStatus(item, 'completed') },
      {
        text: 'Cancel visit',
        style: 'destructive',
        onPress: () =>
          appAlert('Cancel this visit?', `${item.title} on ${formatFriendlyDateTime(item.scheduled_at)}`, [
            { text: 'Keep visit', style: 'cancel' },
            { text: 'Cancel visit', style: 'destructive', onPress: () => void setStatus(item, 'cancelled') },
          ]),
      },
      { text: 'Close', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero: brand header, title and mother photo */}
        <View style={styles.hero}>
          <Image source={heroMother} style={styles.heroImg} resizeMode="cover" />
          <LinearGradient
            colors={[C.pageBg, 'rgba(253,246,240,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.heroFadeLeft}
            pointerEvents="none"
          />
          <LinearGradient
            colors={[C.pageBg, 'rgba(253,246,240,0)']}
            style={styles.heroFadeTop}
            pointerEvents="none"
          />
          <LinearGradient
            colors={['rgba(253,246,240,0)', C.pageBg]}
            style={styles.heroFadeBottom}
            pointerEvents="none"
          />

          <View style={styles.header}>
            <View style={styles.brandRow}>
              <Image source={logoMark} style={styles.logo} accessibilityIgnoresInvertColors />
              <View>
                <Text style={styles.brandName}>Nneka</Text>
                <Text style={styles.brandSub}>Mother & Child Care</Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => router.push('/notifications')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  unreadNotifications > 0
                    ? `Notifications, ${unreadNotifications} unread`
                    : 'Notifications'
                }
                style={styles.bellBtn}
              >
                <SymbolView
                  name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
                  tintColor={C.maroon}
                  size={s(24)}
                />
                {unreadNotifications > 0 ? <View style={styles.bellDot} /> : null}
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/profile')}
                accessibilityRole="button"
                accessibilityLabel="Profile"
                style={styles.avatarBtn}
              >
                <SymbolView
                  name={{ ios: 'person', android: 'person', web: 'person' }}
                  tintColor={C.maroon}
                  size={s(22)}
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <Text style={styles.pageTitle}>Visits</Text>
            <Text style={styles.pageSub} numberOfLines={2}>
              Your antenatal visits, scans and clinic appointments.
            </Text>
            <View style={styles.heroRule} />
          </View>
        </View>

        {/* Add a visit */}
        <Pressable
          onPress={() => openSheet()}
          style={({ pressed }) => [styles.addWrap, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Add a visit"
        >
          <LinearGradient
            colors={['#7A1B47', '#5E0B33', '#4A0828']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.addBtn}
          >
            <View style={styles.addPlus}>
              <SymbolView
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                tintColor={C.maroon}
                size={s(18)}
                weight="bold"
              />
            </View>
            <Text style={styles.addText}>Add a Visit</Text>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              tintColor={C.white}
              size={s(16)}
              weight="semibold"
              style={styles.addChev}
            />
          </LinearGradient>
        </Pressable>

        {/* Upcoming appointment */}
        {initialLoading ? (
          <View style={[styles.upcomingCard, styles.centered]}>
            <ActivityIndicator color={C.maroon} />
          </View>
        ) : loadError ? (
          <Pressable onPress={() => void reload()} style={styles.errorCard} accessibilityRole="button">
            <Text style={styles.error}>{loadError}</Text>
            <Text style={styles.retry}>Tap to try again</Text>
          </Pressable>
        ) : (
          <View style={styles.upcomingCard}>
            <Image source={clinicArt} style={styles.clinicImg} resizeMode="cover" />
            <LinearGradient
              colors={['#FFFBF8', 'rgba(255,251,248,0)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.clinicFade}
              pointerEvents="none"
            />
            <View style={styles.upcomingRow}>
              <View style={styles.calCircle}>
                <SymbolView
                  name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
                  tintColor={C.maroon}
                  size={s(26)}
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.upTitle} numberOfLines={1}>
                  {next ? 'Upcoming Appointment' : 'No visits booked'}
                </Text>
                {next ? (
                  <>
                    <Text style={styles.upDate} numberOfLines={1}>
                      {visitDate(next.scheduled_at)}
                      <Text style={styles.upTime}>{`  •  ${format(new Date(next.scheduled_at), 'h:mm a')}`}</Text>
                    </Text>
                    {next.location ? (
                      <View style={styles.inlineRow}>
                        <SymbolView
                          name={{ ios: 'building.2', android: 'apartment', web: 'apartment' }}
                          tintColor={C.ink}
                          size={s(13)}
                        />
                        <Text style={styles.upLoc} numberOfLines={1}>
                          {next.location}
                        </Text>
                      </View>
                    ) : null}
                  </>
                ) : (
                  <Text style={styles.upEmpty}>Add your next antenatal visit and we will remind you before it.</Text>
                )}
                <Pressable
                  onPress={() => (next ? showDetails(next) : openSheet())}
                  style={({ pressed }) => [styles.detailsBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.detailsText}>{next ? 'View Details' : 'Add a Visit'}</Text>
                  <SymbolView
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    tintColor={C.white}
                    size={s(11)}
                    weight="semibold"
                  />
                </Pressable>
              </View>
            </View>
            {next ? (
              <View style={styles.badge}>
                <View style={styles.badgeDot} />
                <Text style={styles.badgeText}>{countdownLabel(next.scheduled_at)}</Text>
              </View>
            ) : null}
          </View>
        )}

        {upcoming.slice(1).map((item) => (
          <VisitRow key={item.id} item={item} onPress={() => showDetails(item)} />
        ))}

        {doctorBookings.length ? (
          <View style={styles.bookingsWrap}>
            <DoctorBookingsCard
              bookings={doctorBookings}
              onChanged={async () => {
                await reload();
                if (userId) void syncAllReminders(userId, { prompt: true });
              }}
            />
          </View>
        ) : null}

        {/* Care options */}
        <SectionHead title="Your Care Options" onViewAll={() => router.push('/doctors')} />
        <View style={styles.careRow}>
          <CareTile
            title="Book a Doctor"
            subtitle="See a specialist"
            image={iconDoctor}
            bg="#FFE7EA"
            onPress={() => router.push('/doctors')}
          />
          <CareTile
            title="Book Ultrasound"
            subtitle="Scan & check"
            image={iconUltrasound}
            bg="#FFEAD5"
            onPress={() => openSheet('Ultrasound scan')}
          />
          <CareTile
            title="Antenatal Care Guide"
            subtitle="What to expect"
            image={iconAnc}
            bg="#F6E4FA"
            onPress={() => router.push(`/anc/${ancPackId}`)}
          />
        </View>

        {/* Recent visits */}
        <SectionHead
          title="Recent Visits"
          onViewAll={recent.length > 1 ? () => setShowAllRecent((v) => !v) : undefined}
          viewAllLabel={showAllRecent ? 'Show less' : 'View all'}
        />
        {recent.length === 0 && !initialLoading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No past visits yet</Text>
            <Text style={styles.emptyBody}>Visits you mark as attended will show here.</Text>
          </View>
        ) : (
          recentShown.map((item) => (
            <VisitRow
              key={item.id}
              item={item}
              refundStatus={refundByAppointment.get(item.id)?.status}
              onPress={() => showDetails(item)}
            />
          ))
        )}

        {/* Help */}
        <LinearGradient
          colors={['#FBE1E4', '#F8D5DA']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.helpCard}
        >
          <View style={styles.helpIcon}>
            <SymbolView
              name={{ ios: 'headphones', android: 'support_agent', web: 'support_agent' }}
              tintColor={C.maroon}
              size={s(22)}
            />
          </View>
          <View style={styles.flex}>
            <Text style={styles.helpTitle}>Need Help?</Text>
            <Text style={styles.helpSub}>Contact our support team for assistance.</Text>
          </View>
          <Pressable
            onPress={() => router.push('/hospital')}
            style={({ pressed }) => [styles.helpBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Get help"
          >
            <Text style={styles.helpBtnText}>Get Help</Text>
          </Pressable>
        </LinearGradient>
      </ScrollView>

      <Modal
        transparent
        animationType="slide"
        visible={sheetOpen}
        onRequestClose={() => setSheetOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetOpen(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Add a visit</Text>

            <Text style={styles.fieldLabel}>What kind of visit?</Text>
            <View style={styles.chipRow}>
              {TITLE_OPTIONS.map((opt) => {
                const on = opt === title;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => setTitle(opt)}
                    style={[styles.chip, on && styles.chipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{opt}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Date and time</Text>
            <DateField
              mode="datetime"
              value={when}
              onChange={setWhen}
              placeholder="Choose date and time"
              accessibilityLabel="Visit date and time"
              minimumDate={new Date()}
            />

            <Text style={styles.fieldLabel}>Where? (optional)</Text>
            <RNTextInput
              value={location}
              onChangeText={setLocation}
              placeholder="Hospital or clinic name"
              placeholderTextColor="#A898A4"
              style={styles.fieldInput}
              accessibilityLabel="Visit location"
            />

            {formError ? <Text style={styles.error}>{formError}</Text> : null}

            <View style={styles.rowActions}>
              <Pressable
                onPress={() => setSheetOpen(false)}
                style={({ pressed }) => [styles.miniBtn, styles.miniBtnOutline, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={[styles.miniBtnText, { color: C.maroon }]}>Close</Text>
              </Pressable>
              <Pressable
                onPress={() => void addAppointment()}
                disabled={saving}
                style={({ pressed }) => [styles.miniBtn, (pressed || saving) && styles.pressed]}
                accessibilityRole="button"
              >
                {saving ? (
                  <ActivityIndicator color={C.white} />
                ) : (
                  <Text style={styles.miniBtnText}>Save visit</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function SectionHead({
  title,
  onViewAll,
  viewAllLabel = 'View all',
}: {
  title: string;
  onViewAll?: () => void;
  viewAllLabel?: string;
}) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onViewAll ? (
        <Pressable onPress={onViewAll} hitSlop={8} style={styles.viewAll} accessibilityRole="button">
          <Text style={styles.viewAllText}>{viewAllLabel}</Text>
          <SymbolView
            name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
            tintColor={GOLD}
            size={s(13)}
            weight="semibold"
          />
        </Pressable>
      ) : null}
    </View>
  );
}

function CareTile({
  title,
  subtitle,
  image,
  bg,
  onPress,
}: {
  title: string;
  subtitle: string;
  image: ImageSourcePropType;
  bg: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.careTile, { backgroundColor: bg }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <Image source={image} style={styles.careImg} resizeMode="cover" />
      <Text style={styles.careTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
        {title}
      </Text>
      <Text style={styles.careSub} numberOfLines={1}>
        {subtitle}
      </Text>
      <View style={styles.careChev}>
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          tintColor={C.maroon}
          size={s(11)}
          weight="semibold"
        />
      </View>
    </Pressable>
  );
}

function VisitRow({
  item,
  refundStatus,
  onPress,
}: {
  item: Appointment;
  refundStatus?: RefundStatus;
  onPress: () => void;
}) {
  const status =
    item.status === 'completed'
      ? { label: 'Completed', color: '#2E8B57', ios: 'checkmark.circle.fill' as SFSymbol, android: 'check_circle' as const }
      : item.status === 'cancelled'
        ? {
            label: refundStatus ? `Cancelled · ${REFUND_STATUS_LABELS[refundStatus]}` : 'Cancelled',
            color: C.muted,
            ios: 'xmark.circle.fill' as SFSymbol,
            android: 'cancel' as const,
          }
        : { label: countdownLabel(item.scheduled_at), color: GOLD, ios: 'clock.fill' as SFSymbol, android: 'schedule' as const };
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.visitRow, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${visitDate(item.scheduled_at)}, ${status.label}`}
    >
      <Image source={ultrasoundRoom} style={styles.visitImg} resizeMode="cover" />
      <View style={styles.flex}>
        <Text style={styles.visitTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.inlineRow}>
          <SymbolView
            name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
            tintColor={C.ink}
            size={s(14)}
          />
          <Text style={styles.visitDate}>{visitDate(item.scheduled_at)}</Text>
        </View>
        <View style={styles.inlineRow}>
          <SymbolView
            name={{ ios: status.ios, android: status.android, web: status.android }}
            tintColor={status.color}
            size={s(14)}
          />
          <Text style={[styles.visitStatus, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>
      <View style={styles.rowChev}>
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          tintColor={C.maroon}
          size={s(13)}
          weight="semibold"
        />
      </View>
    </Pressable>
  );
}

const cardShadow = {
  shadowColor: '#9A5263',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.pageBg },
  scroll: { paddingBottom: s(28) },
  flex: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.9 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: s(6), marginTop: s(3) },

  hero: { height: s(262), overflow: 'hidden' },
  heroImg: {
    position: 'absolute',
    right: s(-28),
    top: s(2),
    width: HERO_IMG,
    height: HERO_IMG,
  },
  heroFadeLeft: {
    position: 'absolute',
    left: SCREEN_W + s(28) - HERO_IMG,
    top: 0,
    bottom: 0,
    width: s(110),
  },
  heroFadeTop: { position: 'absolute', left: 0, right: 0, top: 0, height: s(30) },
  heroFadeBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: s(16) },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: s(18),
    paddingTop: s(4),
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: s(8) },
  logo: { width: s(52), height: s(52), borderRadius: s(26) },
  brandName: {
    fontFamily: SERIF,
    fontSize: s(29),
    lineHeight: s(32),
    fontWeight: '700',
    color: C.maroon,
  },
  brandSub: { fontSize: s(15), lineHeight: s(18), color: C.maroon, fontWeight: '500' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: s(14), marginTop: s(6) },
  bellBtn: { padding: s(2) },
  bellDot: {
    position: 'absolute',
    top: s(1),
    right: s(2),
    width: s(8),
    height: s(8),
    borderRadius: s(4),
    backgroundColor: '#E0413A',
    borderWidth: 1.5,
    borderColor: C.pageBg,
  },
  avatarBtn: {
    width: s(40),
    height: s(40),
    borderRadius: s(20),
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5A0A23',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  heroCopy: { paddingLeft: s(24), marginTop: s(22), width: s(225) },
  pageTitle: {
    fontFamily: SERIF,
    fontSize: s(46),
    lineHeight: s(52),
    fontWeight: '700',
    color: C.maroon,
  },
  pageSub: { fontSize: s(16), lineHeight: s(20), color: C.ink, marginTop: s(4) },
  heroRule: {
    width: s(62),
    height: s(3),
    borderRadius: 2,
    backgroundColor: '#D9A05B',
    marginTop: s(10),
  },

  addWrap: { marginHorizontal: H_PAD, marginTop: s(-6) },
  addBtn: {
    height: s(52),
    borderRadius: s(26),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(12),
    shadowColor: '#5A0A23',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  addPlus: {
    width: s(30),
    height: s(30),
    borderRadius: s(15),
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { color: C.white, fontSize: s(19), fontWeight: '700' },
  addChev: { position: 'absolute', right: s(22) },

  upcomingCard: {
    marginHorizontal: H_PAD,
    marginTop: s(18),
    minHeight: s(142),
    borderRadius: s(18),
    backgroundColor: '#FFFBF8',
    borderWidth: 1,
    borderColor: '#F3E4E4',
    overflow: 'hidden',
    ...cardShadow,
  },
  clinicImg: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: s(150),
    height: s(92),
  },
  clinicFade: { position: 'absolute', right: s(110), bottom: 0, width: s(40), height: s(92) },
  upcomingRow: {
    flexDirection: 'row',
    gap: s(14),
    paddingLeft: s(16),
    paddingRight: s(12),
    paddingTop: s(16),
    paddingBottom: s(14),
  },
  calCircle: {
    width: s(56),
    height: s(56),
    borderRadius: s(28),
    backgroundColor: '#FAD7DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upTitle: { fontSize: s(18), lineHeight: s(23), fontWeight: '700', color: C.maroon, marginTop: s(2) },
  upDate: { fontSize: s(15.5), lineHeight: s(20), fontWeight: '700', color: C.ink, marginTop: s(6) },
  upTime: { fontWeight: '500' },
  upLoc: { fontSize: s(14), color: C.ink, flexShrink: 1 },
  upEmpty: { fontSize: s(13.5), lineHeight: s(18), color: C.ink, marginTop: s(4), marginRight: s(130) },
  detailsBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(8),
    marginTop: s(12),
    height: s(36),
    paddingHorizontal: s(20),
    borderRadius: s(18),
    backgroundColor: C.maroon,
  },
  detailsText: { color: C.white, fontSize: s(14), fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: s(14),
    right: s(14),
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(6),
    paddingHorizontal: s(10),
    height: s(26),
    borderRadius: s(13),
    backgroundColor: '#FDE4E2',
  },
  badgeDot: { width: s(8), height: s(8), borderRadius: s(4), backgroundColor: '#D63A2F' },
  badgeText: { fontSize: s(13), fontWeight: '600', color: '#C0352B' },

  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: H_PAD,
    marginTop: s(26),
    marginBottom: s(10),
  },
  sectionTitle: { fontSize: s(20), lineHeight: s(25), fontWeight: '700', color: C.maroon },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: s(5) },
  viewAllText: { fontSize: s(14), fontWeight: '600', color: GOLD },

  bookingsWrap: { marginHorizontal: H_PAD, marginTop: s(14) },
  careRow: { flexDirection: 'row', gap: CARE_GAP, paddingHorizontal: H_PAD },
  careTile: {
    width: CARE_W,
    height: s(122),
    borderRadius: s(16),
    paddingHorizontal: s(12),
    overflow: 'hidden',
    ...cardShadow,
  },
  careImg: { width: s(70), height: s(66), alignSelf: 'center' },
  careTitle: { fontSize: s(14), lineHeight: s(18), fontWeight: '700', color: C.ink, marginTop: s(2) },
  careSub: { fontSize: s(12), lineHeight: s(16), color: C.ink, marginTop: s(1) },
  careChev: {
    position: 'absolute',
    right: s(8),
    bottom: s(8),
    width: s(28),
    height: s(28),
    borderRadius: s(14),
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  visitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(18),
    marginHorizontal: H_PAD,
    marginBottom: s(10),
    padding: s(8),
    paddingRight: s(14),
    borderRadius: s(16),
    backgroundColor: C.white,
    ...cardShadow,
  },
  visitImg: { width: s(114), height: s(78), borderRadius: s(10) },
  visitTitle: { fontSize: s(16), lineHeight: s(20), fontWeight: '700', color: C.ink },
  visitDate: { fontSize: s(14), color: C.ink },
  visitStatus: { fontSize: s(13), fontWeight: '600' },
  rowChev: {
    width: s(32),
    height: s(32),
    borderRadius: s(16),
    backgroundColor: '#F8E1E5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    marginHorizontal: H_PAD,
    marginTop: s(8),
    paddingHorizontal: s(14),
    height: s(66),
    borderRadius: s(16),
  },
  helpIcon: {
    width: s(44),
    height: s(44),
    borderRadius: s(22),
    backgroundColor: '#F6C3CB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpTitle: { fontSize: s(15), lineHeight: s(19), fontWeight: '700', color: C.ink },
  helpSub: { fontSize: s(12), lineHeight: s(16), color: C.ink },
  helpBtn: {
    height: s(34),
    paddingHorizontal: s(20),
    borderRadius: s(17),
    backgroundColor: C.maroon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: C.white, fontSize: s(14), fontWeight: '700' },

  emptyCard: {
    marginHorizontal: H_PAD,
    marginBottom: s(10),
    backgroundColor: C.white,
    borderRadius: s(16),
    padding: s(16),
    gap: s(4),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.purpleBorder,
  },
  emptyTitle: { color: C.maroon, fontSize: s(16), fontWeight: '700' },
  emptyBody: { color: C.muted, fontSize: s(14), lineHeight: s(19) },
  errorCard: {
    marginHorizontal: H_PAD,
    marginTop: s(18),
    backgroundColor: '#FFF5F4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F0C9C4',
    padding: 12,
    gap: 4,
  },
  retry: { color: C.maroon, fontSize: 14, fontWeight: '700' },
  error: { color: '#C43B2E', fontSize: 14 },

  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(43,16,42,0.35)',
  },
  sheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingBottom: 32,
    paddingTop: 18,
    paddingHorizontal: 16,
    gap: 8,
  },
  sheetTitle: { color: C.ink, fontSize: 20, fontWeight: '800', marginBottom: 4 },
  fieldLabel: { color: C.ink, fontSize: 14, fontWeight: '700', marginTop: 4 },
  fieldInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    backgroundColor: '#FFFBFC',
    paddingHorizontal: 12,
    color: C.ink,
    fontSize: 16,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: C.purpleSoft,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: C.maroon },
  chipText: { color: C.maroon, fontSize: 14, fontWeight: '700' },
  chipTextOn: { color: C.white },
  rowActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  miniBtn: {
    flex: 1,
    minHeight: 46,
    backgroundColor: C.maroon,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtnOutline: {
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.maroon,
  },
  miniBtnText: { color: C.white, fontSize: 15, fontWeight: '700' },
});
