import { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text as RNText,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { format } from 'date-fns';

import { Panel, SectionHeader } from '@/components/doctors/dashboard';
import {
  appAlert,
  Button,
  EmptyState,
  Icon,
  LoadingState,
  PageHeader,
  Screen,
  StatusMessage,
  TextInput,
  type IconSpec,
} from '@/components/ui';
import { brand, cardShadow, tones } from '@/constants/theme';
import { useProviderDashboard } from '@/features/doctors/useProviderDashboard';
import { decideRefund, maskAccountNumber, syncPayouts, withdraw } from '@/features/payouts/api';
import { COMMISSION_BPS, MIN_WITHDRAWAL_KOBO, REFUND_STATUS_LABELS, nairaToKobo } from '@/features/payouts/money';
import { useEarningsSummary, useProviderEarnings } from '@/features/payouts/useProviderEarnings';
import { formatFriendlyDateTime, formatNaira } from '@/lib/format';

const RECENT_LIMIT = 6;
const QUICK_AMOUNTS = [500_000, 1_000_000, 2_000_000];

type TxItem = {
  id: string;
  at: string;
  title: string;
  subtitle: string;
  amountKobo: number;
  sign: '+' | '−' | '';
  icon: IconSpec;
  tone: { bg: string; fg: string };
};

export default function ProviderEarningsScreen() {
  const router = useRouter();
  const { data, isLoading, isRefetching, error, refetch } = useProviderEarnings();
  const { data: dashboard } = useProviderDashboard();
  const summary = useEarningsSummary(data);

  const [hidden, setHidden] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void syncPayouts().finally(() => void refetch());
    }, [refetch])
  );

  const bookingById = useMemo(
    () => new Map((dashboard?.bookings ?? []).map((b) => [b.id, b])),
    [dashboard?.bookings]
  );

  const transactions = useMemo<TxItem[]>(() => {
    const items: TxItem[] = [];
    for (const e of data?.earnings ?? []) {
      const booking = bookingById.get(e.appointment_id);
      items.push({
        id: `e-${e.id}`,
        at: e.created_at,
        title: booking?.patient_name ? `Visit · ${booking.patient_name}` : 'Completed visit',
        subtitle: `${formatNaira(e.gross_kobo)} − ${formatNaira(e.commission_kobo)} commission`,
        amountKobo: e.net_kobo,
        sign: '+',
        icon: { ios: 'stethoscope', android: 'stethoscope' },
        tone: tones.green,
      });
    }
    for (const w of data?.withdrawals ?? []) {
      const label =
        w.status === 'successful' ? 'Paid out' : w.status === 'failed' ? 'Failed · balance restored' : 'Processing';
      items.push({
        id: `w-${w.id}`,
        at: w.created_at,
        title: `Withdrawal to ${w.bank_name}`,
        subtitle: `${maskAccountNumber(w.account_number)} · ${label}`,
        amountKobo: w.amount_kobo,
        sign: w.status === 'failed' ? '' : '−',
        icon: { ios: 'arrow.up.right', android: 'north_east' },
        tone: w.status === 'failed' ? tones.danger : tones.plum,
      });
    }
    for (const r of data?.refunds ?? []) {
      if (r.status === 'requested') continue;
      const booking = bookingById.get(r.appointment_id);
      items.push({
        id: `r-${r.id}`,
        at: r.updated_at,
        title: booking?.patient_name ? `Refund · ${booking.patient_name}` : 'Patient refund',
        subtitle: REFUND_STATUS_LABELS[r.status],
        amountKobo: r.amount_kobo,
        sign: '',
        icon: { ios: 'arrow.uturn.backward', android: 'undo' },
        tone: tones.amber,
      });
    }
    return items.sort((a, b) => b.at.localeCompare(a.at));
  }, [data, bookingById]);

  const visibleTx = showAll ? transactions : transactions.slice(0, RECENT_LIMIT);
  const amountKobo = nairaToKobo(Number(amount.replace(/[^0-9.]/g, '')) || 0);
  const money = (kobo: number) => (hidden ? '₦ ••••' : formatNaira(kobo));

  const openWithdraw = () => {
    if (!data?.bankAccount) {
      appAlert('Add a bank account', 'Add a verified bank account before withdrawing your earnings.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Add account', onPress: () => router.push('/provider/bank-account') },
      ]);
      return;
    }
    setAmount('');
    setFormError(null);
    setSheetOpen(true);
  };

  const submitWithdraw = async () => {
    if (amountKobo < MIN_WITHDRAWAL_KOBO) {
      setFormError(`Minimum withdrawal is ${formatNaira(MIN_WITHDRAWAL_KOBO)}.`);
      return;
    }
    if (amountKobo > summary.balanceKobo) {
      setFormError('Amount is more than your available balance.');
      return;
    }
    setWithdrawing(true);
    setFormError(null);
    try {
      const res = await withdraw(amountKobo);
      setSheetOpen(false);
      await refetch();
      appAlert(
        res.status === 'successful' ? 'Withdrawal sent' : 'Withdrawal processing',
        res.status === 'successful'
          ? `${formatNaira(amountKobo)} has been sent to your bank account.`
          : `${formatNaira(amountKobo)} is on its way to your bank. This usually takes a few minutes.`,
        undefined,
        { tone: 'success' }
      );
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Withdrawal failed. Please try again.');
      void refetch();
    } finally {
      setWithdrawing(false);
    }
  };

  const decide = (refundId: string, approve: boolean, label: string) =>
    appAlert(
      approve ? 'Approve refund?' : 'Decline refund?',
      approve
        ? `${label} will be refunded to the patient's original payment method.`
        : `The patient will not be refunded for ${label}.`,
      [
        { text: 'Back', style: 'cancel' },
        {
          text: approve ? 'Approve' : 'Decline',
          style: approve ? 'default' : 'destructive',
          onPress: async () => {
            setDecidingId(refundId);
            try {
              const { refund } = await decideRefund(refundId, approve);
              await refetch();
              if (approve && refund.status === 'failed') {
                appAlert('Refund not sent', refund.failure_reason ?? 'The refund could not be processed.');
              }
            } catch (e) {
              appAlert('Could not update refund', e instanceof Error ? e.message : 'Please try again.');
            } finally {
              setDecidingId(null);
            }
          },
        },
      ]
    );

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <PageHeader eyebrow="Doctor" title="Earnings & payouts" />

      <StatusMessage kind="danger" message={error instanceof Error ? error.message : null} />

      {isLoading ? (
        <LoadingState label="Loading your earnings…" />
      ) : (
        <>
          <LinearGradient colors={['#8E1840', '#6A1232']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.heroTop}>
              <RNText style={styles.heroLabel}>Available balance</RNText>
              <Pressable
                onPress={() => setHidden((h) => !h)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={hidden ? 'Show balance' : 'Hide balance'}
              >
                <Icon
                  name={hidden ? { ios: 'eye.slash', android: 'visibility_off' } : { ios: 'eye', android: 'visibility' }}
                  color="rgba(255,255,255,0.85)"
                  size={18}
                />
              </Pressable>
            </View>
            <RNText style={styles.heroBalance}>{money(summary.balanceKobo)}</RNText>
            {summary.inFlightKobo > 0 ? (
              <RNText style={styles.heroSub}>{`${formatNaira(summary.inFlightKobo)} withdrawal processing`}</RNText>
            ) : (
              <RNText style={styles.heroSub}>{`Lifetime earnings ${money(summary.lifetimeKobo)}`}</RNText>
            )}
            <View style={styles.heroActions}>
              <Pressable
                onPress={openWithdraw}
                accessibilityRole="button"
                style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]}
              >
                <Icon name={{ ios: 'arrow.up.right', android: 'north_east' }} color={brand.burgundy} size={16} />
                <RNText style={styles.heroBtnText}>Withdraw</RNText>
              </Pressable>
              <Pressable
                onPress={() => router.push('/provider/bank-account')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.heroBtnGhost, pressed && styles.pressed]}
              >
                <Icon name={{ ios: 'building.columns', android: 'account_balance' }} color={brand.white} size={16} />
                <RNText style={styles.heroBtnGhostText}>{data?.bankAccount ? 'Bank account' : 'Add bank'}</RNText>
              </Pressable>
            </View>
          </LinearGradient>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <RNText style={styles.statValue}>{money(summary.weekKobo)}</RNText>
              <RNText style={styles.statLabel}>This week</RNText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <RNText style={styles.statValue}>{money(summary.monthKobo)}</RNText>
              <RNText style={styles.statLabel}>This month</RNText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <RNText style={styles.statValue}>{money(summary.commissionKobo)}</RNText>
              <RNText style={styles.statLabel}>{`Nneka fee (${COMMISSION_BPS / 100}%)`}</RNText>
            </View>
          </View>

          {data?.bankAccount ? (
            <Pressable
              onPress={() => router.push('/provider/bank-account')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.bankRow, pressed && styles.pressed]}
            >
              <View style={[styles.txIcon, { backgroundColor: tones.teal.bg }]}>
                <Icon name={{ ios: 'building.columns', android: 'account_balance' }} color={tones.teal.fg} size={18} />
              </View>
              <View style={styles.flex}>
                <RNText style={styles.txTitle}>{data.bankAccount.account_name}</RNText>
                <RNText style={styles.txSub}>
                  {`${data.bankAccount.bank_name} · ${maskAccountNumber(data.bankAccount.account_number)}`}
                </RNText>
              </View>
              <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} color={brand.burgundy} size={13} />
            </Pressable>
          ) : null}

          {summary.pendingRefunds.length > 0 ? (
            <>
              <SectionHeader title={`Refund requests (${summary.pendingRefunds.length})`} />
              {summary.pendingRefunds.map((r) => {
                const booking = bookingById.get(r.appointment_id);
                const label = formatNaira(r.amount_kobo);
                return (
                  <View key={r.id} style={styles.refundCard}>
                    <RNText style={styles.txTitle}>{booking?.patient_name ?? 'Patient'}</RNText>
                    <RNText style={styles.txSub}>
                      {booking
                        ? `Cancelled visit on ${formatFriendlyDateTime(booking.scheduled_at)} · ${label}`
                        : `Cancelled visit · ${label}`}
                    </RNText>
                    <RNText style={styles.txSub}>Cancelled less than 24 hours before the visit.</RNText>
                    {r.reason ? <RNText style={styles.reason}>“{r.reason}”</RNText> : null}
                    <View style={styles.actions}>
                      <Button
                        title="Decline"
                        variant="outline"
                        style={styles.flex}
                        disabled={decidingId === r.id}
                        onPress={() => decide(r.id, false, label)}
                      />
                      <Button
                        title="Approve refund"
                        style={styles.flex}
                        loading={decidingId === r.id}
                        onPress={() => decide(r.id, true, label)}
                      />
                    </View>
                  </View>
                );
              })}
            </>
          ) : null}

          <SectionHeader
            title="Transactions"
            action={transactions.length > RECENT_LIMIT ? (showAll ? 'Show less' : 'View all') : undefined}
            onAction={() => setShowAll((v) => !v)}
          />
          {transactions.length === 0 ? (
            <EmptyState
              icon={{ ios: 'banknote', android: 'payments' }}
              title="No earnings yet"
              description="When you mark a paid visit as completed, your earnings (after the 10% Nneka fee) appear here."
            />
          ) : (
            <Panel>
              {visibleTx.map((t, i) => (
                <View key={t.id} style={[styles.txRow, i < visibleTx.length - 1 && styles.txDivider]}>
                  <View style={[styles.txIcon, { backgroundColor: t.tone.bg }]}>
                    <Icon name={t.icon} color={t.tone.fg} size={16} />
                  </View>
                  <View style={styles.flex}>
                    <RNText style={styles.txTitle} numberOfLines={1}>
                      {t.title}
                    </RNText>
                    <RNText style={styles.txSub} numberOfLines={1}>
                      {`${format(new Date(t.at), 'd MMM')} · ${t.subtitle}`}
                    </RNText>
                  </View>
                  <RNText style={[styles.txAmount, t.sign === '+' && styles.txAmountIn]}>
                    {hidden ? '••••' : `${t.sign}${formatNaira(t.amountKobo)}`}
                  </RNText>
                </View>
              ))}
            </Panel>
          )}
        </>
      )}

      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetOpen(false)} accessibilityLabel="Close" />
          <View style={styles.sheet}>
            <View style={styles.grabber} />
            <RNText style={styles.sheetTitle}>Withdraw earnings</RNText>
            <RNText style={styles.txSub}>{`Available: ${formatNaira(summary.balanceKobo)}`}</RNText>
            {data?.bankAccount ? (
              <RNText style={styles.txSub}>
                {`To ${data.bankAccount.account_name} · ${data.bankAccount.bank_name} ${maskAccountNumber(data.bankAccount.account_number)}`}
              </RNText>
            ) : null}
            <TextInput
              label="Amount (₦)"
              value={amount}
              onChangeText={setAmount}
              keyboardType="number-pad"
              placeholder={String(MIN_WITHDRAWAL_KOBO / 100)}
              accessibilityLabel="Withdrawal amount in naira"
            />
            <View style={styles.chips}>
              {QUICK_AMOUNTS.filter((k) => k <= summary.balanceKobo).map((k) => (
                <Pressable key={k} onPress={() => setAmount(String(k / 100))} style={styles.chip}>
                  <RNText style={styles.chipText}>{formatNaira(k)}</RNText>
                </Pressable>
              ))}
              {summary.balanceKobo >= MIN_WITHDRAWAL_KOBO ? (
                <Pressable onPress={() => setAmount(String(Math.floor(summary.balanceKobo / 100)))} style={styles.chip}>
                  <RNText style={styles.chipText}>All</RNText>
                </Pressable>
              ) : null}
            </View>
            <StatusMessage kind="danger" message={formError} />
            <Button
              title={amountKobo > 0 ? `Withdraw ${formatNaira(amountKobo)}` : 'Withdraw'}
              loading={withdrawing}
              onPress={() => void submitWithdraw()}
            />
            <RNText style={styles.sheetNote}>{`Minimum ${formatNaira(MIN_WITHDRAWAL_KOBO)}. Paid out via Flutterwave.`}</RNText>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  hero: { borderRadius: 22, padding: 18, gap: 4, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroLabel: { fontSize: 12.5, fontWeight: '700', color: 'rgba(255,255,255,0.8)', letterSpacing: 0.3 },
  heroBalance: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: brand.white, letterSpacing: -0.5 },
  heroSub: { fontSize: 12.5, color: 'rgba(255,255,255,0.85)' },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  heroBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: brand.white,
    borderRadius: 999,
    paddingVertical: 11,
  },
  heroBtnText: { fontSize: 14, fontWeight: '800', color: brand.burgundy },
  heroBtnGhost: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    borderRadius: 999,
    paddingVertical: 11,
  },
  heroBtnGhostText: { fontSize: 14, fontWeight: '800', color: brand.white },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    paddingVertical: 14,
    ...cardShadow,
  },
  stat: { flex: 1, alignItems: 'center', gap: 3, paddingHorizontal: 4 },
  statValue: { fontSize: 15, fontWeight: '800', color: brand.burgundyDeep },
  statLabel: { fontSize: 11.5, color: brand.muted, textAlign: 'center' },
  statDivider: { width: 1, height: 30, backgroundColor: brand.border },
  bankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: brand.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 14,
    ...cardShadow,
  },
  refundCard: {
    backgroundColor: brand.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 14,
    gap: 6,
    ...cardShadow,
  },
  reason: {
    fontSize: 13.5,
    lineHeight: 20,
    color: brand.ink,
    backgroundColor: brand.sand,
    borderRadius: 12,
    padding: 10,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  txDivider: { borderBottomWidth: 1, borderBottomColor: brand.border },
  txIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  txTitle: { fontSize: 14.5, fontWeight: '800', color: brand.ink },
  txSub: { fontSize: 12.5, lineHeight: 17, color: brand.muted, marginTop: 1 },
  txAmount: { fontSize: 14.5, fontWeight: '800', color: brand.ink },
  txAmountIn: { color: tones.green.fg },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(42,24,32,0.4)' },
  sheet: {
    backgroundColor: brand.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    paddingBottom: 36,
    gap: 10,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: brand.border },
  sheetTitle: { fontSize: 19, fontWeight: '800', color: brand.burgundyDeep },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: brand.rose, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 13, fontWeight: '800', color: brand.burgundy },
  sheetNote: { fontSize: 12, color: brand.muted, textAlign: 'center' },
});
