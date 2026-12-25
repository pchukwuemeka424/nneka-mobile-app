// Supabase Edge Function: sos-alert
// Deploy with: supabase functions deploy sos-alert
// Secrets (set via supabase secrets set):
//   SOS_SMS_PROVIDER=termii|africastalking
//   SOS_SMS_PROVIDER_KEY=...
//   TERMII_SENDER_ID=Nneka (optional)
//   AT_USERNAME=... (Africa's Talking)
// Never put service-role keys in the mobile app.
// Do not report success unless a channel actually accepts the message.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

type DeliveryAttempt = {
  channel: string;
  ok: boolean;
  target?: string;
  provider?: string;
  error?: string;
  providerRef?: string;
};

async function sendViaTermii(input: {
  apiKey: string;
  to: string;
  body: string;
  senderId: string;
}): Promise<{ ok: boolean; ref?: string; error?: string }> {
  try {
    const res = await fetch('https://api.ng.termii.com/api/sms/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: input.to.replace(/\D/g, ''),
        from: input.senderId,
        sms: input.body,
        type: 'plain',
        channel: 'generic',
        api_key: input.apiKey,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: typeof json?.message === 'string' ? json.message : `HTTP ${res.status}` };
    }
    const code = String(json?.code ?? json?.message ?? '');
    const ok = code === 'ok' || /success/i.test(code) || res.status < 300;
    return {
      ok,
      ref: json?.message_id ? String(json.message_id) : undefined,
      error: ok ? undefined : JSON.stringify(json),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Termii request failed' };
  }
}

async function sendViaAfricasTalking(input: {
  apiKey: string;
  username: string;
  to: string;
  body: string;
}): Promise<{ ok: boolean; ref?: string; error?: string }> {
  try {
    const form = new URLSearchParams();
    form.set('username', input.username);
    form.set('to', input.to);
    form.set('message', input.body);

    const res = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        apiKey: input.apiKey,
      },
      body: form.toString(),
    });
    const json = await res.json().catch(() => ({}));
    const recipients = json?.SMSMessageData?.Recipients ?? [];
    const first = Array.isArray(recipients) ? recipients[0] : null;
    const statusCode = Number(first?.statusCode ?? 0);
    const ok = res.ok && (statusCode === 100 || statusCode === 101 || /success/i.test(String(first?.status ?? '')));
    return {
      ok,
      ref: first?.messageId ? String(first.messageId) : undefined,
      error: ok ? undefined : JSON.stringify(json),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Africa\'s Talking request failed' };
  }
}

async function sendSms(to: string, body: string): Promise<DeliveryAttempt> {
  const provider = (Deno.env.get('SOS_SMS_PROVIDER') ?? 'termii').toLowerCase();
  const apiKey = Deno.env.get('SOS_SMS_PROVIDER_KEY');
  if (!apiKey) {
    return { channel: 'sms', ok: false, target: to, error: 'SMS provider not configured' };
  }

  if (provider === 'africastalking') {
    const username = Deno.env.get('AT_USERNAME');
    if (!username) {
      return { channel: 'sms', ok: false, target: to, provider, error: 'AT_USERNAME not configured' };
    }
    const result = await sendViaAfricasTalking({ apiKey, username, to, body });
    return {
      channel: 'sms',
      ok: result.ok,
      target: to,
      provider,
      providerRef: result.ref,
      error: result.error,
    };
  }

  const senderId = Deno.env.get('TERMII_SENDER_ID') ?? 'Nneka';
  const result = await sendViaTermii({ apiKey, to, body, senderId });
  return {
    channel: 'sms',
    ok: result.ok,
    target: to,
    provider: 'termii',
    providerRef: result.ref,
    error: result.error,
  };
}

Deno.serve(async (req) => {
  try {
    const { sosEventId } = await req.json();
    if (!sosEventId) {
      return new Response(JSON.stringify({ error: 'sosEventId required' }), { status: 400 });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: 'Server misconfigured' }), { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: event, error: eventError } = await admin
      .from('sos_events')
      .select('*')
      .eq('id', sosEventId)
      .single();

    if (eventError || !event) {
      return new Response(JSON.stringify({ error: 'SOS event not found' }), { status: 404 });
    }

    const [{ data: contacts }, { data: profile }, { data: emergencyProfile }] = await Promise.all([
      admin.from('emergency_contacts').select('*').eq('user_id', event.user_id),
      admin.from('profiles').select('full_name, phone').eq('id', event.user_id).maybeSingle(),
      admin
        .from('emergency_profiles')
        .select('blood_group, allergies, notes, hospital_id')
        .eq('user_id', event.user_id)
        .maybeSingle(),
    ]);

    let hospitalName: string | null = null;
    let hospitalPhone: string | null = null;
    if (emergencyProfile?.hospital_id) {
      const { data: hospital } = await admin
        .from('hospitals')
        .select('name, phone')
        .eq('id', emergencyProfile.hospital_id)
        .maybeSingle();
      hospitalName = hospital?.name ?? null;
      hospitalPhone = hospital?.phone ?? null;
    }

    const motherName = profile?.full_name?.trim() || 'A Nneka mother';
    const mapsLink =
      event.latitude != null && event.longitude != null
        ? `https://maps.google.com/?q=${event.latitude},${event.longitude}`
        : 'Location unavailable';

    const details = [
      `NNEKA SOS: ${motherName} needs urgent help.`,
      `Location: ${mapsLink}`,
      hospitalName ? `Preferred hospital: ${hospitalName}${hospitalPhone ? ` (${hospitalPhone})` : ''}` : null,
      emergencyProfile?.blood_group ? `Blood group: ${emergencyProfile.blood_group}` : null,
      emergencyProfile?.allergies ? `Allergies: ${emergencyProfile.allergies}` : null,
      'If nearby, assist and call 112 / nearest maternity facility.',
    ]
      .filter(Boolean)
      .join(' ');

    const deliveryLog: DeliveryAttempt[] = [];

    if (!contacts?.length) {
      deliveryLog.push({
        channel: 'sms',
        ok: false,
        error: 'No emergency contacts on file',
      });
    }

    for (const contact of contacts ?? []) {
      const attempt = await sendSms(contact.phone, details);
      deliveryLog.push(attempt);
    }

    const anySuccess = deliveryLog.some((item) => item.ok);
    const status = anySuccess ? 'sent' : 'failed';

    await admin
      .from('sos_events')
      .update({ status, delivery_log: deliveryLog })
      .eq('id', sosEventId);

    return new Response(JSON.stringify({ status, deliveryLog }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500 }
    );
  }
});
