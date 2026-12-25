// Supabase Edge Function: flutterwave
// Visit payments, policy-based refunds, doctor payout accounts and withdrawals.
// Every call is authenticated with the caller's Supabase JWT. Money moves only
// through service-role RPCs after re-verifying with the Flutterwave API; the
// Flutterwave account's single webhook belongs to another app, so results are
// confirmed on return from checkout and by the sync_* actions.
//
// Secrets: FLUTTERWAVE_SECRET_KEY (+ SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY).

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import {
  clients,
  corsHeaders,
  flw,
  flwKey,
  HttpError,
  json,
  newReference,
  rpcError,
} from '../_shared/flutterwave.ts';

const ALLOWED_REDIRECT = /^(nneka|exp|exps|https):\/\//;

type Action =
  | 'pay_init'
  | 'pay_verify'
  | 'sync_payments'
  | 'cancel_booking'
  | 'decide_refund'
  | 'sync_refunds'
  | 'banks'
  | 'resolve_account'
  | 'save_bank_account'
  | 'withdraw'
  | 'sync_withdrawals';

type Body = {
  action?: Action;
  appointment_id?: string;
  redirect_url?: string;
  reason?: string;
  refund_id?: string;
  approve?: boolean;
  bank_code?: string;
  bank_name?: string;
  account_number?: string;
  amount_kobo?: number;
};

type RefundRow = {
  id: string;
  appointment_id: string;
  amount_kobo: number;
  status: string;
  flw_refund_id: number | null;
};

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

type FlwTransaction = { id?: number; status?: string; amount?: number; currency?: string; tx_ref?: string };

const EXPO_SEND = 'https://exp.host/--/api/v2/push/send';

type ExpoTicket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message: string; details?: { error?: string } };

function formatSlot(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-NG', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toUTCString();
  }
}

async function notifyDoctorBookingPaid(admin: SupabaseClient, reference: string) {
  try {
    const { data: appt } = await admin
      .from('appointments')
      .select('id, user_id, provider_id, scheduled_at, visit_mode, status')
      .eq('payment_reference', reference)
      .maybeSingle();

    if (!appt || !appt.provider_id || appt.status !== 'scheduled') return;

    const [providerRes, patientRes] = await Promise.all([
      admin.from('providers').select('user_id, timezone').eq('id', appt.provider_id).maybeSingle(),
      admin.from('profiles').select('full_name').eq('id', appt.user_id).maybeSingle(),
    ]);

    const doctorUserId = providerRes.data?.user_id;
    if (!doctorUserId) return;

    const patientName = patientRes.data?.full_name?.trim() || 'A patient';
    const modeLabel = appt.visit_mode === 'video' ? 'video' : 'in-person';
    const when = formatSlot(appt.scheduled_at, providerRes.data?.timezone || 'Africa/Lagos');
    const title = 'Booking payment received';
    const body = `${patientName} paid for their ${modeLabel} visit on ${when}. The appointment is now confirmed.`;

    await admin.from('notifications').upsert(
      {
        user_id: doctorUserId,
        title,
        body,
        href: '/provider/schedule',
        kind: 'booking-paid',
        dedupe_key: `booking-paid:${appt.id}`,
        data: { href: '/provider/schedule', appointmentId: appt.id, kind: 'booking-paid' },
      },
      { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }
    );

    const { data: tokenRows } = await admin
      .from('push_tokens')
      .select('expo_push_token')
      .eq('user_id', doctorUserId)
      .eq('is_active', true);

    const tokens = (tokenRows ?? []).map((r) => r.expo_push_token).filter(Boolean);
    if (tokens.length === 0) return;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    };
    const expoToken = Deno.env.get('EXPO_ACCESS_TOKEN');
    if (expoToken) headers.Authorization = `Bearer ${expoToken}`;

    const messages = tokens.map((to) => ({
      to,
      title,
      body,
      data: { href: '/provider/schedule', appointmentId: appt.id, kind: 'booking-paid' },
      sound: 'nneka_notification.wav' as const,
      channelId: 'bookings',
      priority: 'high' as const,
    }));

    const expoRes = await fetch(EXPO_SEND, {
      method: 'POST',
      headers,
      body: JSON.stringify(messages),
    });
    if (!expoRes.ok) return;

    const payload = (await expoRes.json()) as { data?: ExpoTicket[] };
    const deadTokens: string[] = [];
    (payload.data ?? []).forEach((ticket, i) => {
      if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
        const dead = tokens[i];
        if (dead) deadTokens.push(dead);
      }
    });
    if (deadTokens.length > 0) {
      await admin.from('push_tokens').update({ is_active: false }).in('expo_push_token', deadTokens);
    }
  } catch {
    // Push notification must never fail payment settlement.
  }
}

async function settlePayment(admin: SupabaseClient, reference: string, expectedKobo: number, currency: string) {
  const res = await flw<FlwTransaction>(
    `/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`
  );
  const tx = res.body.data;
  if (!res.ok || !tx) return null;
  const paidKobo = Math.round(Number(tx.amount ?? 0) * 100);
  if (tx.status !== 'successful' || tx.currency !== currency || paidKobo < expectedKobo) {
    return tx.status === 'failed' ? { failed: true as const } : null;
  }
  const { data: before } = await admin
    .from('appointments')
    .select('payment_status')
    .eq('payment_reference', reference)
    .maybeSingle();

  const { data, error } = await admin.rpc('fw_settle_booking_payment', {
    p_reference: reference,
    p_flw_transaction_id: tx.id ?? null,
  });
  if (error) throw rpcError(error.message);
  await issueApprovedRefundFor(admin, { appointmentReference: reference });
  const settled = data as { status: string; payment_status: string };
  if (before?.payment_status !== 'paid' && settled.payment_status === 'paid' && settled.status === 'scheduled') {
    await notifyDoctorBookingPaid(admin, reference);
  }
  return settled;
}

async function loadOwnAppointment(admin: SupabaseClient, userId: string, appointmentId?: string) {
  if (!appointmentId) throw new HttpError(400, 'Missing appointment.');
  const { data, error } = await admin
    .from('appointments')
    .select('id, user_id, status, payment_status, price_kobo, currency, provider_id, payment_reference, title')
    .eq('id', appointmentId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data || !data.provider_id) throw new HttpError(404, 'Booking not found.');
  return data;
}

// ---------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------

function refundOutcome(status?: string): 'refunded' | 'failed' | 'processing' {
  const s = String(status ?? '').toLowerCase();
  if (s === 'completed' || s === 'successful' || s === 'success') return 'refunded';
  if (s === 'failed') return 'failed';
  return 'processing';
}

/** Issues an approved refund exactly once: the row is claimed by moving it to processing first. */
async function issueRefund(admin: SupabaseClient, refund: RefundRow) {
  const { data: claimed } = await admin
    .from('booking_refunds')
    .update({ status: 'processing' })
    .eq('id', refund.id)
    .eq('status', 'approved')
    .select('id')
    .maybeSingle();
  if (!claimed) return;

  const { data: appt } = await admin
    .from('appointments')
    .select('flw_transaction_id, payment_reference')
    .eq('id', refund.appointment_id)
    .maybeSingle();
  let transactionId = appt?.flw_transaction_id as number | null | undefined;
  if (!transactionId && appt?.payment_reference) {
    const res = await flw<FlwTransaction>(
      `/transactions/verify_by_reference?tx_ref=${encodeURIComponent(appt.payment_reference)}`
    );
    transactionId = res.body.data?.id;
  }
  if (!transactionId) {
    await admin.rpc('fw_settle_refund', {
      p_refund_id: refund.id,
      p_status: 'failed',
      p_reason: 'Original payment could not be found',
    });
    return;
  }

  let res: Awaited<ReturnType<typeof flw<{ id?: number; status?: string }>>>;
  try {
    res = await flw<{ id?: number; status?: string }>(`/transactions/${transactionId}/refund`, {
      method: 'POST',
      body: { amount: refund.amount_kobo / 100 },
    });
  } catch {
    // Unknown outcome: release the claim so the next sync retries (Flutterwave rejects double refunds).
    await admin.from('booking_refunds').update({ status: 'approved' }).eq('id', refund.id);
    return;
  }

  if (!res.ok || !res.body.data?.id) {
    await admin.rpc('fw_settle_refund', {
      p_refund_id: refund.id,
      p_status: 'failed',
      p_reason: res.body.message ?? 'Refund was rejected',
    });
    return;
  }
  await admin.rpc('fw_settle_refund', {
    p_refund_id: refund.id,
    p_status: refundOutcome(res.body.data.status),
    p_flw_refund_id: res.body.data.id,
  });
}

async function issueApprovedRefundFor(
  admin: SupabaseClient,
  target: { appointmentId?: string; appointmentReference?: string; refundId?: string }
) {
  let query = admin
    .from('booking_refunds')
    .select('id, appointment_id, amount_kobo, status, flw_refund_id')
    .eq('status', 'approved');
  if (target.refundId) query = query.eq('id', target.refundId);
  else if (target.appointmentId) query = query.eq('appointment_id', target.appointmentId);
  else if (target.appointmentReference) {
    const { data: appt } = await admin
      .from('appointments')
      .select('id')
      .eq('payment_reference', target.appointmentReference)
      .maybeSingle();
    if (!appt) return;
    query = query.eq('appointment_id', appt.id);
  }
  const { data } = await query.maybeSingle();
  if (data) await issueRefund(admin, data as RefundRow);
}

async function pollRefund(admin: SupabaseClient, refund: RefundRow) {
  if (!refund.flw_refund_id) return;
  const res = await flw<{ status?: string }>(`/refunds/${refund.flw_refund_id}`);
  if (!res.ok) return;
  const outcome = refundOutcome(res.body.data?.status);
  if (outcome !== 'processing') {
    await admin.rpc('fw_settle_refund', {
      p_refund_id: refund.id,
      p_status: outcome,
      p_reason: outcome === 'failed' ? 'Refund failed' : null,
    });
  }
}

async function readRefund(admin: SupabaseClient, appointmentId: string) {
  const { data } = await admin
    .from('booking_refunds')
    .select('*')
    .eq('appointment_id', appointmentId)
    .maybeSingle();
  return data;
}

// ---------------------------------------------------------------------------
// Payouts
// ---------------------------------------------------------------------------

function assertAccount(bankCode?: string, accountNumber?: string) {
  if (!bankCode?.trim()) throw new HttpError(400, 'Select your bank');
  if (!/^\d{10}$/.test(accountNumber ?? '')) {
    throw new HttpError(400, 'Account number must be 10 digits');
  }
}

async function resolveAccount(bankCode: string, accountNumber: string): Promise<string> {
  const res = await flw<{ account_name?: string }>('/accounts/resolve', {
    method: 'POST',
    body: { account_number: accountNumber, account_bank: bankCode },
  });
  const name = res.body.data?.account_name?.trim();
  if (!res.ok || !name) {
    throw new HttpError(422, "We couldn't verify this account. Check the bank and account number.");
  }
  return name;
}

async function requireProviderId(admin: SupabaseClient, userId: string): Promise<string> {
  const { data } = await admin.from('providers').select('id').eq('user_id', userId).maybeSingle();
  if (!data) throw new HttpError(403, 'Only doctor accounts can manage payouts');
  return data.id as string;
}

async function syncTransfer(admin: SupabaseClient, reference: string, transferId: number) {
  const res = await flw<{ status?: string; complete_message?: string }>(`/transfers/${transferId}`);
  const status = res.body.data?.status?.toUpperCase();
  if (!res.ok || !status) return;
  if (status === 'SUCCESSFUL' || status === 'FAILED') {
    await admin.rpc('fw_settle_withdrawal', {
      p_reference: reference,
      p_status: status === 'SUCCESSFUL' ? 'successful' : 'failed',
      p_flw_transfer_id: transferId,
      p_reason: status === 'FAILED' ? res.body.data?.complete_message ?? 'Transfer failed' : null,
    });
  }
}

// ---------------------------------------------------------------------------

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const { user: userClient, admin } = clients(req);
    const {
      data: { user },
    } = await userClient.auth.getUser();
    if (!user) throw new HttpError(401, 'Unauthorized');

    const body = (await req.json().catch(() => ({}))) as Body;

    switch (body.action) {
      case 'pay_init': {
        const appt = await loadOwnAppointment(admin, user.id, body.appointment_id);
        if (appt.payment_status === 'paid') throw new HttpError(409, 'This appointment is already paid.');
        if (appt.status !== 'awaiting_payment') {
          throw new HttpError(409, 'This booking is not ready for payment yet.');
        }
        if (!appt.price_kobo || appt.price_kobo <= 0) throw new HttpError(409, 'This booking has no price set.');
        flwKey();
        const currency = appt.currency ?? 'NGN';

        // A retry replaces the stored reference, so settle any earlier attempt first.
        if (appt.payment_reference) {
          const previous = await settlePayment(admin, appt.payment_reference, appt.price_kobo, currency);
          if (previous && 'payment_status' in previous && previous.payment_status === 'paid') {
            return json({ alreadyPaid: true, status: previous.status });
          }
        }

        const { data: profile } = await admin
          .from('profiles')
          .select('full_name, phone')
          .eq('id', user.id)
          .maybeSingle();
        const reference = newReference('nnk_pay');

        const res = await flw('/charges?type=bank_transfer', {
          method: 'POST',
          body: {
            tx_ref: reference,
            amount: appt.price_kobo / 100,
            currency,
            email: user.email || `${user.id}@users.nneka.app`,
            fullname: profile?.full_name || undefined,
            phone_number: profile?.phone ?? user.phone ?? undefined,
            meta: { appointment_id: appt.id, user_id: user.id, purpose: 'doctor_booking' },
          },
        });
        const auth = res.body.meta?.authorization;
        if (!res.ok || !auth || !auth.transfer_account || !auth.transfer_bank) {
          throw new HttpError(502, res.body.message ?? 'Could not generate transfer account.');
        }

        const { error } = await admin
          .from('appointments')
          .update({ payment_reference: reference, payment_status: 'pending' })
          .eq('id', appt.id);
        if (error) throw new HttpError(500, error.message);

        return json({
          reference,
          method: 'bank_transfer',
          bank_transfer: {
            account_number: String(auth.transfer_account),
            bank_name: String(auth.transfer_bank),
            amount: Number(auth.transfer_amount ?? appt.price_kobo / 100),
            expires_at: auth.account_expiration ? String(auth.account_expiration) : null,
            note: auth.transfer_note ? String(auth.transfer_note) : null,
          },
        });
      }

      case 'pay_verify': {
        const appt = await loadOwnAppointment(admin, user.id, body.appointment_id);
        if (appt.payment_status !== 'paid' && appt.payment_reference && appt.price_kobo) {
          const settled = await settlePayment(
            admin,
            appt.payment_reference,
            appt.price_kobo,
            appt.currency ?? 'NGN'
          );
          if (settled && 'payment_status' in settled) {
            return json({ status: settled.status, paymentStatus: settled.payment_status });
          }
          if (settled && 'failed' in settled && appt.payment_status === 'pending') {
            await admin.from('appointments').update({ payment_status: 'unpaid' }).eq('id', appt.id);
            return json({ status: appt.status, paymentStatus: 'unpaid' });
          }
        }
        return json({ status: appt.status, paymentStatus: appt.payment_status });
      }

      case 'sync_payments': {
        const { data: open } = await admin
          .from('appointments')
          .select('payment_reference, price_kobo, currency')
          .eq('user_id', user.id)
          .eq('payment_status', 'pending')
          .not('payment_reference', 'is', null)
          .limit(10);
        for (const a of open ?? []) {
          await settlePayment(admin, a.payment_reference, a.price_kobo ?? 0, a.currency ?? 'NGN');
        }
        return json({ synced: open?.length ?? 0 });
      }

      case 'cancel_booking': {
        if (!body.appointment_id) throw new HttpError(400, 'Missing appointment.');
        const { data: appointment, error } = await userClient.rpc('cancel_booking', {
          p_appointment_id: body.appointment_id,
          p_reason: body.reason ?? null,
        });
        if (error) throw rpcError(error.message);
        await issueApprovedRefundFor(admin, { appointmentId: body.appointment_id });
        return json({ appointment, refund: await readRefund(admin, body.appointment_id) });
      }

      case 'decide_refund': {
        if (!body.refund_id) throw new HttpError(400, 'Missing refund.');
        const { data: decided, error } = await userClient.rpc('decide_refund', {
          p_refund_id: body.refund_id,
          p_approve: body.approve === true,
        });
        if (error) throw rpcError(error.message);
        if (body.approve === true) await issueApprovedRefundFor(admin, { refundId: body.refund_id });
        const { data: refund } = await admin
          .from('booking_refunds')
          .select('*')
          .eq('id', body.refund_id)
          .maybeSingle();
        return json({ refund: refund ?? decided });
      }

      case 'sync_refunds': {
        const { data: provider } = await admin
          .from('providers')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();
        const owner = provider
          ? `user_id.eq.${user.id},provider_id.eq.${provider.id}`
          : `user_id.eq.${user.id}`;
        const { data: open } = await admin
          .from('booking_refunds')
          .select('id, appointment_id, amount_kobo, status, flw_refund_id')
          .or(owner)
          .in('status', ['approved', 'processing'])
          .limit(10);
        for (const r of (open ?? []) as RefundRow[]) {
          if (r.status === 'approved') await issueRefund(admin, r);
          else await pollRefund(admin, r);
        }
        return json({ synced: open?.length ?? 0 });
      }

      case 'banks': {
        const res = await flw<{ code: string; name: string }[]>('/banks/NG');
        if (!res.ok || !Array.isArray(res.body.data)) throw new HttpError(502, 'Could not load banks');
        const seen = new Set<string>();
        const banks = res.body.data
          .map((b) => ({ code: String(b.code), name: String(b.name).trim() }))
          .filter((b) => {
            const key = `${b.code}:${b.name.toLowerCase()}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        return json({ banks });
      }

      case 'resolve_account': {
        assertAccount(body.bank_code, body.account_number);
        return json({ account_name: await resolveAccount(body.bank_code!, body.account_number!) });
      }

      case 'save_bank_account': {
        assertAccount(body.bank_code, body.account_number);
        if (!body.bank_name?.trim()) throw new HttpError(400, 'Select your bank');
        const providerId = await requireProviderId(admin, user.id);
        const accountName = await resolveAccount(body.bank_code!, body.account_number!);
        const { data, error } = await admin
          .from('provider_bank_accounts')
          .upsert({
            provider_id: providerId,
            bank_code: body.bank_code!.trim(),
            bank_name: body.bank_name!.trim(),
            account_number: body.account_number!,
            account_name: accountName,
            verified_at: new Date().toISOString(),
          })
          .select()
          .single();
        if (error) throw new HttpError(500, error.message);
        return json({ account: data });
      }

      case 'withdraw': {
        const amountKobo = Math.round(Number(body.amount_kobo));
        if (!Number.isFinite(amountKobo) || amountKobo <= 0) throw new HttpError(400, 'Enter a valid amount');
        flwKey();

        const reference = newReference('nnk_wd');
        const { data: wd, error } = await admin.rpc('fw_begin_withdrawal', {
          p_user_id: user.id,
          p_amount_kobo: amountKobo,
          p_reference: reference,
        });
        if (error || !wd) throw rpcError(error?.message ?? 'Withdrawal failed');

        let res: Awaited<ReturnType<typeof flw<{ id?: number; status?: string }>>>;
        try {
          res = await flw<{ id?: number; status?: string }>('/transfers', {
            method: 'POST',
            body: {
              account_bank: wd.bank_code,
              account_number: wd.account_number,
              amount: amountKobo / 100,
              currency: 'NGN',
              reference,
              narration: 'Nneka doctor payout',
              debit_currency: 'NGN',
            },
          });
        } catch {
          // Unknown outcome: keep it processing; sync_withdrawals settles it.
          await admin.rpc('fw_settle_withdrawal', { p_reference: reference, p_status: 'processing' });
          return json({ reference, status: 'processing' });
        }

        if (!res.ok || !res.body.data?.id) {
          const reason = res.body.message ?? 'Transfer was rejected';
          await admin.rpc('fw_settle_withdrawal', { p_reference: reference, p_status: 'failed', p_reason: reason });
          throw new HttpError(502, `Payout failed: ${reason}. Your balance has been restored.`);
        }

        const transferStatus = res.body.data.status?.toUpperCase();
        const { data: settled } = await admin.rpc('fw_settle_withdrawal', {
          p_reference: reference,
          p_status: transferStatus === 'SUCCESSFUL' ? 'successful' : 'processing',
          p_flw_transfer_id: res.body.data.id,
        });
        return json({ reference, status: settled?.status ?? 'processing' });
      }

      case 'sync_withdrawals': {
        const providerId = await requireProviderId(admin, user.id);
        const { data: open } = await admin
          .from('provider_withdrawals')
          .select('reference, flw_transfer_id')
          .eq('provider_id', providerId)
          .in('status', ['pending', 'processing'])
          .not('flw_transfer_id', 'is', null)
          .limit(10);
        for (const w of open ?? []) await syncTransfer(admin, w.reference, Number(w.flw_transfer_id));
        return json({ synced: open?.length ?? 0 });
      }

      default:
        throw new HttpError(400, 'Unknown action');
    }
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    return json({ error: e instanceof Error ? e.message : 'Request failed' }, 500);
  }
});
