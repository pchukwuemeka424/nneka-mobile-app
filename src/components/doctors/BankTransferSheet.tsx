import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, StatusMessage } from '@/components/ui';
import { brand, tones } from '@/constants/theme';
import {
  verifyBookingPayment,
  type BankTransferDetails,
  type PaymentResult,
} from '@/features/payments/api';
import { formatNaira } from '@/lib/format';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Props = {
  visible: boolean;
  appointmentId: string | null;
  title: string;
  transfer: BankTransferDetails | null;
  onClose: () => void;
  onConfirmed: (result: PaymentResult) => void;
};

export function BankTransferSheet({
  visible,
  appointmentId,
  title,
  transfer,
  onClose,
  onConfirmed,
}: Props) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'account' | 'amount' | null>(null);

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const copy = async (field: 'account' | 'amount', value: string) => {
    try {
      await Clipboard.setStringAsync(value);
      setCopied(field);
      setTimeout(() => setCopied((cur) => (cur === field ? null : cur)), 2000);
    } catch {
      // Text remains selectable
    }
  };

  const confirm = async () => {
    if (!appointmentId || busy) return;
    setError(null);
    setBusy(true);
    try {
      let res = await verifyBookingPayment(appointmentId);
      for (let i = 0; i < 3 && res.paymentStatus !== 'paid'; i++) {
        await sleep(2000);
        res = await verifyBookingPayment(appointmentId);
      }
      setBusy(false);
      if (res.paymentStatus === 'paid') {
        onConfirmed(res);
      } else {
        setError("We haven't received your transfer yet. If you just sent it, wait a few seconds and tap again.");
      }
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : 'Could not verify payment yet. Please try again.');
    }
  };

  if (!transfer) return null;
  const amountKobo = Math.round(transfer.amount * 100);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
          <View style={styles.grabber} />
          <View style={styles.head}>
            <View style={styles.flex}>
              <RNText style={styles.title}>Pay by bank transfer</RNText>
              <RNText style={styles.sub} numberOfLines={1}>
                {title}
              </RNText>
            </View>
            <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <Icon name={{ ios: 'xmark', android: 'close' }} color={brand.muted} size={18} />
            </Pressable>
          </View>

          <View style={styles.card}>
            <View style={styles.row}>
              <RNText style={styles.label}>Bank name</RNText>
              <RNText style={styles.value} selectable>
                {transfer.bank_name}
              </RNText>
            </View>

            <View style={[styles.row, styles.divider]}>
              <View style={styles.flex}>
                <RNText style={styles.label}>Account number</RNText>
                <RNText style={styles.accountNumber} selectable>
                  {transfer.account_number}
                </RNText>
              </View>
              <Pressable
                onPress={() => void copy('account', transfer.account_number)}
                style={styles.copyBtn}
                accessibilityRole="button"
                accessibilityLabel="Copy account number"
              >
                <RNText style={styles.copyText}>{copied === 'account' ? 'Copied' : 'Copy'}</RNText>
              </Pressable>
            </View>

            <View style={[styles.row, styles.divider]}>
              <View style={styles.flex}>
                <RNText style={styles.label}>Exact amount</RNText>
                <RNText style={styles.amount} selectable>
                  {formatNaira(amountKobo)}
                </RNText>
              </View>
              <Pressable
                onPress={() => void copy('amount', String(transfer.amount))}
                style={styles.copyBtn}
                accessibilityRole="button"
                accessibilityLabel="Copy amount"
              >
                <RNText style={styles.copyText}>{copied === 'amount' ? 'Copied' : 'Copy'}</RNText>
              </Pressable>
            </View>
          </View>

          <RNText style={styles.note}>
            Transfer the exact amount from your bank app to this one-time Flutterwave account, then tap below.
            {transfer.expires_at ? ` Account expires ${transfer.expires_at}.` : ''}
          </RNText>

          <StatusMessage kind="danger" message={error} />

          <Button
            title={busy ? 'Checking transfer…' : "I've transferred"}
            loading={busy}
            onPress={() => void confirm()}
          />
          <Button title="Cancel" variant="ghost" disabled={busy} onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(42,24,32,0.45)' },
  sheet: {
    backgroundColor: brand.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: brand.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 19, fontWeight: '800', color: brand.burgundyDeep },
  sub: { fontSize: 13, color: brand.muted, marginTop: 2 },
  card: {
    backgroundColor: brand.sand,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 14,
    gap: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: brand.border, paddingTop: 12 },
  label: { fontSize: 12, fontWeight: '600', color: brand.muted },
  value: { fontSize: 15, fontWeight: '800', color: brand.ink },
  accountNumber: { fontSize: 20, fontWeight: '800', color: brand.burgundyDeep, letterSpacing: 1, marginTop: 2 },
  amount: { fontSize: 18, fontWeight: '800', color: tones.green.fg, marginTop: 2 },
  copyBtn: {
    backgroundColor: brand.rose,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  copyText: { fontSize: 12.5, fontWeight: '800', color: brand.burgundy },
  note: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
});
