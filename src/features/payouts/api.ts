import { flutterwave, type BookingRefund } from '@/features/payments/api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database';

type Tables = Database['public']['Tables'];
export type ProviderWallet = Tables['provider_wallets']['Row'];
export type ProviderEarning = Tables['provider_earnings']['Row'];
export type ProviderWithdrawal = Tables['provider_withdrawals']['Row'];
export type ProviderBankAccount = Tables['provider_bank_accounts']['Row'];
export type Bank = { code: string; name: string };

export type ProviderEarningsData = {
  wallet: ProviderWallet | null;
  earnings: ProviderEarning[];
  withdrawals: ProviderWithdrawal[];
  refunds: BookingRefund[];
  bankAccount: ProviderBankAccount | null;
};

/** Common Nigerian banks shown while the full Flutterwave list loads. */
export const COMMON_BANKS: Bank[] = [
  { code: '044', name: 'Access Bank' },
  { code: '058', name: 'GTBank' },
  { code: '057', name: 'Zenith Bank' },
  { code: '011', name: 'First Bank' },
  { code: '033', name: 'UBA' },
  { code: '070', name: 'Fidelity Bank' },
  { code: '214', name: 'FCMB' },
  { code: '232', name: 'Sterling Bank' },
  { code: '035', name: 'Wema Bank' },
  { code: '221', name: 'Stanbic IBTC' },
  { code: '50211', name: 'Kuda Bank' },
  { code: '999992', name: 'OPay' },
  { code: '999991', name: 'PalmPay' },
  { code: '50515', name: 'Moniepoint MFB' },
];

export async function fetchProviderEarnings(): Promise<ProviderEarningsData> {
  if (!isSupabaseConfigured) {
    return { wallet: null, earnings: [], withdrawals: [], refunds: [], bankAccount: null };
  }
  const [wallet, earnings, withdrawals, refunds, bank] = await Promise.all([
    supabase.from('provider_wallets').select('*').maybeSingle(),
    supabase.from('provider_earnings').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('provider_withdrawals').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('booking_refunds').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('provider_bank_accounts').select('*').maybeSingle(),
  ]);
  for (const res of [wallet, earnings, withdrawals, refunds, bank]) if (res.error) throw res.error;
  return {
    wallet: wallet.data,
    earnings: earnings.data ?? [],
    withdrawals: withdrawals.data ?? [],
    refunds: refunds.data ?? [],
    bankAccount: bank.data,
  };
}

export async function listBanks(): Promise<Bank[]> {
  const { banks } = await flutterwave<{ banks: Bank[] }>('banks');
  return banks ?? [];
}

export async function resolveAccount(bankCode: string, accountNumber: string): Promise<string> {
  const { account_name } = await flutterwave<{ account_name: string }>('resolve_account', {
    bank_code: bankCode,
    account_number: accountNumber,
  });
  return account_name;
}

export async function saveBankAccount(bank: Bank, accountNumber: string): Promise<ProviderBankAccount> {
  const { account } = await flutterwave<{ account: ProviderBankAccount }>('save_bank_account', {
    bank_code: bank.code,
    bank_name: bank.name,
    account_number: accountNumber,
  });
  return account;
}

export async function removeBankAccount(providerId: string): Promise<void> {
  const { error } = await supabase.from('provider_bank_accounts').delete().eq('provider_id', providerId);
  if (error) throw error;
}

export function withdraw(amountKobo: number): Promise<{ reference: string; status: string }> {
  return flutterwave('withdraw', { amount_kobo: amountKobo });
}

export function decideRefund(refundId: string, approve: boolean): Promise<{ refund: BookingRefund }> {
  return flutterwave('decide_refund', { refund_id: refundId, approve });
}

/** Settles transfers and refunds that finished while the screen was closed. */
export async function syncPayouts(): Promise<void> {
  await Promise.allSettled([flutterwave('sync_withdrawals'), flutterwave('sync_refunds')]);
}

export function maskAccountNumber(accountNumber: string) {
  return accountNumber.length <= 4 ? accountNumber : `•••• ${accountNumber.slice(-4)}`;
}
