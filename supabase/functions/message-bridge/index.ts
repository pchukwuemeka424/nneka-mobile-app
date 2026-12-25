// Low-bandwidth SMS / WhatsApp bridge for opt-in nudges.
// Secrets: SOS_SMS_PROVIDER, SOS_SMS_PROVIDER_KEY, TERMII_SENDER_ID,
//          AT_USERNAME, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID
// Honest delivery only — never fake success.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

type DeliveryAttempt = {
  channel: string;
  ok: boolean;
  target?: string;
  error?: string;
  providerRef?: string;
};

async function sendSms(to: string, body: string): Promise<DeliveryAttempt> {
  const provider = (Deno.env.get('SOS_SMS_PROVIDER') ?? 'termii').toLowerCase();
  const apiKey = Deno.env.get('SOS_SMS_PROVIDER_KEY');
  if (!apiKey) {
    return { channel: 'sms', ok: false, target: to, error: 'SMS provider not configured' };
  }

  if (provider === 'africastalking') {
    const username = Deno.env.get('AT_USERNAME');
    if (!username) {
      return { channel: 'sms', ok: false, target: to, error: 'AT_USERNAME not configured' };
    }
    const form = new URLSearchParams();
    form.set('username', username);
    form.set('to', to);
    form.set('message', body);
    const res = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        apiKey,
      },
      body: form.toString(),
    });
    const json = await res.json().catch(() => ({}));
    const recipients = json?.SMSMessageData?.Recipients ?? [];
    const first = Array.isArray(recipients) ? recipients[0] : null;
    const statusCode = Number(first?.statusCode ?? 0);
    const ok = res.ok && (statusCode === 100 || statusCode === 101 || /success/i.test(String(first?.status ?? '')));
    return {
      channel: 'sms',
      ok,
      target: to,
      providerRef: first?.messageId ? String(first.messageId) : undefined,
      error: ok ? undefined : JSON.stringify(json),
    };
  }

  const senderId = Deno.env.get('TERMII_SENDER_ID') ?? 'Nneka';
  const res = await fetch('https://api.ng.termii.com/api/sms/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: to.replace(/\D/g, ''),
      from: senderId,
      sms: body,
      type: 'plain',
      channel: 'generic',
      api_key: apiKey,
    }),
  });
  const json = await res.json().catch(() => ({}));
  const code = String(json?.code ?? json?.message ?? '');
  const ok = code === 'ok' || /success/i.test(code) || res.status < 300;
  return {
    channel: 'sms',
    ok,
    target: to,
    providerRef: json?.message_id ? String(json.message_id) : undefined,
    error: ok ? undefined : JSON.stringify(json),
  };
}

async function sendWhatsApp(to: string, body: string): Promise<DeliveryAttempt> {
  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  if (!token || !phoneNumberId) {
    return { channel: 'whatsapp', ok: false, target: to, error: 'WhatsApp Business API not configured' };
  }

  const res = await fetch(`https://graph.facebook.com/v19.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: to.replace(/\D/g, ''),
      type: 'text',
      text: { body },
    }),
  });
  const json = await res.json().catch(() => ({}));
  const ok = res.ok && Boolean(json?.messages?.[0]?.id);
  return {
    channel: 'whatsapp',
    ok,
    target: to,
    providerRef: json?.messages?.[0]?.id ? String(json.messages[0].id) : undefined,
    error: ok ? undefined : JSON.stringify(json),
  };
}

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const messageId = payload?.messageId as string | undefined;
    if (!messageId) {
      return new Response(JSON.stringify({ error: 'messageId required' }), { status: 400 });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: 'Server misconfigured' }), { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: message, error } = await admin
      .from('message_outbox')
      .select('*')
      .eq('id', messageId)
      .single();

    if (error || !message) {
      return new Response(JSON.stringify({ error: 'Message not found' }), { status: 404 });
    }

    const attempt =
      message.channel === 'whatsapp'
        ? await sendWhatsApp(message.target_phone, message.body)
        : await sendSms(message.target_phone, message.body);

    const status = attempt.ok ? 'sent' : 'failed';
    await admin
      .from('message_outbox')
      .update({ status, delivery_log: [attempt] })
      .eq('id', messageId);

    return new Response(JSON.stringify({ status, deliveryLog: [attempt] }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500 }
    );
  }
});
