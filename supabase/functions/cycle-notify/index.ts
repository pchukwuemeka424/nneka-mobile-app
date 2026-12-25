// Supabase Edge Function: cycle-notify
// Sends due Cycle Intelligence notifications through the Expo Push API and
// processes push receipts. Invoked every 5 minutes by pg_cron
// (public.dispatch_cycle_notifications) with a shared secret from Vault.
//
// Deploy with verify_jwt = false: the caller is authenticated by the
// `x-cycle-notify-secret` header, checked against Vault via a service-role RPC.
//
// Env (set automatically by Supabase): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Optional secret: EXPO_ACCESS_TOKEN (only if "enhanced push security" is on in Expo).
// Never put service-role keys in the mobile app.

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const EXPO_SEND = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS = 'https://exp.host/--/api/v2/push/getReceipts';
const BATCH = 100;
const MAX_ATTEMPTS = 3;

type DueRow = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  href: string;
  category: string;
  kind?: string;
  channel_id?: string;
  tokens: string[];
};

type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  data: Record<string, string>;
  sound: 'nneka_notification.wav';
  channelId: string;
  priority: 'default';
};

type Ticket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message: string; details?: { error?: string } };

type StoredTicket = { ticket: string; token: string };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function expoHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
  };
  const token = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json({ error: 'Server not configured' }, 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const secret = req.headers.get('x-cycle-notify-secret') ?? '';
  const { data: authorised, error: authError } = await admin.rpc('cycle_notify_secret_ok', {
    p_secret: secret,
  });
  if (authError || authorised !== true) return json({ error: 'Unauthorised' }, 401);

  const summary = { claimed: 0, sent: 0, failed: 0, retried: 0, skipped: 0, receiptsChecked: 0, tokensDeactivated: 0 };
  const deadTokens = new Set<string>();

  // -------------------------------------------------------------------------
  // 1. Send due notifications
  // -------------------------------------------------------------------------
  const { data: due, error: claimError } = await admin.rpc('claim_due_cycle_notifications', { p_limit: 300 });
  if (claimError) return json({ error: claimError.message }, 500);
  const rows = (due ?? []) as DueRow[];
  summary.claimed = rows.length;

  const noToken = rows.filter((r) => r.tokens.length === 0);
  if (noToken.length) {
    await admin
      .from('scheduled_notifications')
      .update({ status: 'skipped', last_error: 'no_active_token' })
      .in('id', noToken.map((r) => r.id));
    summary.skipped += noToken.length;
  }

  if (rows.length) {
    await admin.from('notifications').upsert(
      rows.map((row) => {
        const kind = row.kind || 'cycle';
        return {
          user_id: row.user_id,
          title: row.title,
          body: row.body,
          href: row.href,
          kind,
          dedupe_key: `${kind}:${row.id}`,
          data: { href: row.href, kind, scheduled_notification_id: row.id },
        };
      }),
      { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }
    );
  }

  const messages: { rowId: string; message: ExpoMessage }[] = [];
  for (const row of rows) {
    const kind = row.kind || 'cycle';
    const channelId = row.channel_id || 'cycle';
    for (const token of row.tokens) {
      messages.push({
        rowId: row.id,
        message: {
          to: token,
          title: row.title,
          body: row.body,
          data: { href: row.href, kind, scheduled_notification_id: row.id },
          sound: 'nneka_notification.wav',
          channelId,
          priority: 'default',
        },
      });
    }
  }

  const outcome = new Map<string, { ok: StoredTicket[]; errors: string[]; retry: boolean }>();
  for (const row of rows) outcome.set(row.id, { ok: [], errors: [], retry: false });

  for (const batch of chunk(messages, BATCH)) {
    try {
      const res = await fetch(EXPO_SEND, {
        method: 'POST',
        headers: expoHeaders(),
        body: JSON.stringify(batch.map((m) => m.message)),
      });
      if (!res.ok) {
        const retry = res.status === 429 || res.status >= 500;
        for (const m of batch) {
          const o = outcome.get(m.rowId)!;
          o.errors.push(`HTTP ${res.status}`);
          o.retry ||= retry;
        }
        continue;
      }
      const payload = (await res.json()) as { data?: Ticket[] };
      const tickets = payload.data ?? [];
      batch.forEach((m, i) => {
        const o = outcome.get(m.rowId)!;
        const t = tickets[i];
        if (!t) {
          o.errors.push('missing ticket');
          o.retry = true;
        } else if (t.status === 'ok') {
          o.ok.push({ ticket: t.id, token: m.message.to });
        } else {
          const code = t.details?.error ?? t.message;
          o.errors.push(code);
          if (code === 'DeviceNotRegistered') deadTokens.add(m.message.to);
          if (code === 'MessageRateExceeded') o.retry = true;
        }
      });
    } catch (e) {
      for (const m of batch) {
        const o = outcome.get(m.rowId)!;
        o.errors.push(e instanceof Error ? e.message : 'network error');
        o.retry = true;
      }
    }
  }

  const attemptsById = new Map(rows.map((r) => [r.id, 0]));
  if (rows.length) {
    const { data: attemptRows } = await admin
      .from('scheduled_notifications')
      .select('id, attempts')
      .in('id', rows.map((r) => r.id));
    for (const a of attemptRows ?? []) attemptsById.set(a.id, a.attempts);
  }

  const now = new Date().toISOString();
  for (const row of rows) {
    if (row.tokens.length === 0) continue;
    const o = outcome.get(row.id)!;
    if (o.ok.length > 0) {
      summary.sent += 1;
      await admin
        .from('scheduled_notifications')
        .update({
          status: 'sent',
          sent_at: now,
          expo_tickets: o.ok,
          last_error: o.errors.length ? o.errors.join('; ').slice(0, 500) : null,
        })
        .eq('id', row.id);
    } else if (o.retry && (attemptsById.get(row.id) ?? MAX_ATTEMPTS) < MAX_ATTEMPTS) {
      summary.retried += 1;
      await admin
        .from('scheduled_notifications')
        .update({
          status: 'pending',
          send_at: new Date(Date.now() + 10 * 60_000).toISOString(),
          last_error: o.errors.join('; ').slice(0, 500),
        })
        .eq('id', row.id);
    } else {
      summary.failed += 1;
      await admin
        .from('scheduled_notifications')
        .update({ status: 'failed', last_error: o.errors.join('; ').slice(0, 500) || 'unknown' })
        .eq('id', row.id);
    }
  }

  // -------------------------------------------------------------------------
  // 2. Receipts for notifications sent 15+ minutes ago
  // -------------------------------------------------------------------------
  const cutoff = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data: awaiting } = await admin
    .from('scheduled_notifications')
    .select('id, expo_tickets')
    .eq('status', 'sent')
    .is('receipt_checked_at', null)
    .lt('sent_at', cutoff)
    .limit(300);

  const ticketOwner = new Map<string, { rowId: string; token: string }>();
  for (const r of awaiting ?? []) {
    for (const t of (r.expo_tickets ?? []) as StoredTicket[]) {
      ticketOwner.set(t.ticket, { rowId: r.id, token: t.token });
    }
  }

  const receiptErrors = new Map<string, string[]>();
  for (const ids of chunk(Array.from(ticketOwner.keys()), 300)) {
    try {
      const res = await fetch(EXPO_RECEIPTS, {
        method: 'POST',
        headers: expoHeaders(),
        body: JSON.stringify({ ids }),
      });
      if (!res.ok) continue;
      const payload = (await res.json()) as {
        data?: Record<string, { status: 'ok' | 'error'; message?: string; details?: { error?: string } }>;
      };
      for (const [ticket, receipt] of Object.entries(payload.data ?? {})) {
        if (receipt.status !== 'error') continue;
        const owner = ticketOwner.get(ticket);
        if (!owner) continue;
        const code = receipt.details?.error ?? receipt.message ?? 'error';
        if (code === 'DeviceNotRegistered') deadTokens.add(owner.token);
        receiptErrors.set(owner.rowId, [...(receiptErrors.get(owner.rowId) ?? []), code]);
      }
    } catch {
      // Receipts are retried on the next run.
    }
  }

  const checkedIds = (awaiting ?? []).map((r) => r.id);
  if (checkedIds.length) {
    await admin.from('scheduled_notifications').update({ receipt_checked_at: now }).in('id', checkedIds);
    summary.receiptsChecked = checkedIds.length;
  }
  for (const [rowId, errors] of receiptErrors) {
    await admin
      .from('scheduled_notifications')
      .update({ last_error: `receipt: ${errors.join('; ')}`.slice(0, 500) })
      .eq('id', rowId);
  }

  if (deadTokens.size) {
    await admin.from('push_tokens').update({ is_active: false }).in('expo_push_token', Array.from(deadTokens));
    summary.tokensDeactivated = deadTokens.size;
  }

  return json(summary);
});
