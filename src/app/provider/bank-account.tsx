import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import {
  appAlert,
  Button,
  Icon,
  InfoNote,
  LoadingState,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  TextInput,
} from '@/components/ui';
import { brand, cardShadow, tones } from '@/constants/theme';
import {
  COMMON_BANKS,
  listBanks,
  maskAccountNumber,
  removeBankAccount,
  resolveAccount,
  saveBankAccount,
  type Bank,
} from '@/features/payouts/api';
import { providerEarningsKey, useProviderEarnings } from '@/features/payouts/useProviderEarnings';
import { useAuthStore } from '@/stores/authStore';

export default function ProviderBankAccountScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { data, isLoading } = useProviderEarnings();
  const current = data?.bankAccount ?? null;

  const [banks, setBanks] = useState<Bank[]>(COMMON_BANKS);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [bank, setBank] = useState<Bank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolveSeq = useRef(0);

  useEffect(() => {
    void listBanks()
      .then((list) => {
        if (list.length) setBanks(list);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setAccountName(null);
    setError(null);
    if (!bank || accountNumber.length !== 10) return;
    const seq = ++resolveSeq.current;
    setResolving(true);
    resolveAccount(bank.code, accountNumber)
      .then((name) => {
        if (seq === resolveSeq.current) setAccountName(name);
      })
      .catch((e) => {
        if (seq === resolveSeq.current) setError(e instanceof Error ? e.message : 'Could not verify account.');
      })
      .finally(() => {
        if (seq === resolveSeq.current) setResolving(false);
      });
  }, [bank, accountNumber]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? banks.filter((b) => b.name.toLowerCase().includes(q)) : banks;
  }, [banks, search]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: providerEarningsKey(userId) });

  const save = async () => {
    if (!bank || !accountName) return;
    setSaving(true);
    setError(null);
    try {
      await saveBankAccount(bank, accountNumber);
      await refresh();
      appAlert('Bank account saved', `Payouts will go to ${accountName}.`, undefined, { tone: 'success' });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this account.');
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    appAlert('Remove bank account?', 'You will need to add an account again before withdrawing.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!current) return;
          try {
            await removeBankAccount(current.provider_id);
            await refresh();
          } catch (e) {
            appAlert('Could not remove', e instanceof Error ? e.message : 'Please try again.');
          }
        },
      },
    ]);

  return (
    <Screen>
      <PageHeader eyebrow="Payouts" title="Bank account" />

      {isLoading ? (
        <LoadingState label="Loading…" />
      ) : (
        <>
          {current ? (
            <View style={styles.currentCard}>
              <View style={styles.bankIcon}>
                <Icon name={{ ios: 'building.columns', android: 'account_balance' }} color={tones.teal.fg} size={20} />
              </View>
              <View style={styles.flex}>
                <RNText style={styles.currentName}>{current.account_name}</RNText>
                <RNText style={styles.caption}>
                  {`${current.bank_name} · ${maskAccountNumber(current.account_number)}`}
                </RNText>
                <View style={styles.verified}>
                  <Icon name={{ ios: 'checkmark.seal.fill', android: 'verified' }} color={tones.green.fg} size={13} />
                  <RNText style={styles.verifiedText}>Verified with Flutterwave</RNText>
                </View>
              </View>
              <Pressable onPress={remove} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove bank account">
                <Icon name={{ ios: 'trash', android: 'delete' }} color={tones.danger.fg} size={18} />
              </Pressable>
            </View>
          ) : null}

          <SectionCard
            title={current ? 'Change account' : 'Add payout account'}
            icon={{ ios: 'banknote', android: 'payments' }}
          >
            <RNText style={styles.label}>Bank</RNText>
            <Pressable
              onPress={() => {
                setSearch('');
                setPickerOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Select bank"
              style={styles.select}
            >
              <RNText style={[styles.selectText, !bank && styles.placeholder]}>{bank?.name ?? 'Select your bank'}</RNText>
              <Icon name={{ ios: 'chevron.down', android: 'expand_more' }} color={brand.muted} size={14} />
            </Pressable>

            <TextInput
              label="Account number"
              value={accountNumber}
              onChangeText={(t) => setAccountNumber(t.replace(/\D/g, '').slice(0, 10))}
              keyboardType="number-pad"
              placeholder="10-digit NUBAN"
              maxLength={10}
              accessibilityLabel="Account number"
            />

            {resolving ? <RNText style={styles.caption}>Verifying account…</RNText> : null}
            {accountName ? (
              <View style={styles.resolved}>
                <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle' }} color={tones.green.fg} size={16} />
                <RNText style={styles.resolvedText}>{accountName}</RNText>
              </View>
            ) : null}
            <StatusMessage kind="danger" message={error} />

            <Button
              title="Save account"
              loading={saving}
              disabled={!accountName || resolving}
              onPress={() => void save()}
            />
          </SectionCard>

          <InfoNote title="Name check">
            The account name comes from your bank. Payouts only go to accounts verified this way.
          </InfoNote>
        </>
      )}

      <Modal visible={pickerOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.picker}>
          <View style={styles.pickerHead}>
            <RNText style={styles.pickerTitle}>Select bank</RNText>
            <Pressable onPress={() => setPickerOpen(false)} hitSlop={10} accessibilityRole="button">
              <RNText style={styles.pickerClose}>Close</RNText>
            </Pressable>
          </View>
          <TextInput value={search} onChangeText={setSearch} placeholder="Search banks" accessibilityLabel="Search banks" />
          <FlatList
            data={filtered}
            keyExtractor={(b) => `${b.code}-${b.name}`}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setBank(item);
                  setPickerOpen(false);
                }}
                style={({ pressed }) => [styles.bankItem, pressed && styles.pressed]}
              >
                <RNText style={styles.bankItemText}>{item.name}</RNText>
                {bank?.code === item.code ? (
                  <Icon name={{ ios: 'checkmark', android: 'check' }} color={brand.burgundy} size={14} />
                ) : null}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  currentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 16,
    ...cardShadow,
  },
  bankIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: tones.teal.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentName: { fontSize: 15.5, fontWeight: '800', color: brand.ink },
  caption: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  verifiedText: { fontSize: 11.5, fontWeight: '700', color: tones.green.fg },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: brand.ink },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: brand.white,
  },
  selectText: { fontSize: 15, color: brand.ink, fontWeight: '600' },
  placeholder: { color: brand.faint, fontWeight: '500' },
  resolved: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: tones.green.bg,
    borderRadius: 12,
    padding: 10,
  },
  resolvedText: { fontSize: 14, fontWeight: '800', color: tones.green.fg },
  picker: { flex: 1, backgroundColor: brand.page, padding: 18, gap: 10 },
  pickerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pickerTitle: { fontSize: 19, fontWeight: '800', color: brand.burgundyDeep },
  pickerClose: { fontSize: 15, fontWeight: '700', color: brand.burgundy },
  bankItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: brand.border,
  },
  bankItemText: { fontSize: 15, color: brand.ink },
});
