// Supabase Edge Function: notify-doctor-booking
// Sends an Expo push notification to the doctor when a mother requests an appointment.
// Authenticated via the caller's Supabase JWT; verifies the caller owns the appointment.
//
// Env (set automatically by Supabase): SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
// Optional secret: EXPO_ACCESS_TOKEN (if enhanced push security is enabled in Expo).

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const EXPO_SEND = 'https://exp.host/--/api/v2/push/send';

type ExpoTicket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message: string; details?: { error?: string } };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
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

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) return json({ error: 'Server not configured' }, 500);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) return json({ error: 'Unauthorized' }, 401);

  let appointmentId: string | undefined;
  try {
    const body = (await req.json()) as { appointmentId?: string };
    appointmentId = body.appointmentId;
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  if (!appointmentId) return json({ error: 'appointmentId is required' }, 400);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: appt, error: apptErr } = await admin
    .from('appointments')
    .select('id, user_id, provider_id, scheduled_at, visit_mode')
    .eq('id', appointmentId)
    .maybeSingle();

  if (apptErr || !appt) return json({ error: 'Appointment not found' }, 404);
  if (appt.user_id !== userData.user.id) return json({ error: 'Forbidden' }, 403);
  if (!appt.provider_id) return json({ sent: 0, reason: 'no_provider' });

  const [providerRes, patientRes] = await Promise.all([
    admin
      .from('providers')
      .select('user_id, timezone')
      .eq('id', appt.provider_id)
      .maybeSingle(),
    admin
      .from('profiles')
      .select('full_name')
      .eq('id', appt.user_id)
      .maybeSingle(),
  ]);

  const doctorUserId = providerRes.data?.user_id;
  if (!doctorUserId) return json({ sent: 0, reason: 'doctor_unlinked' });

  const patientName = patientRes.data?.full_name?.trim() || 'A patient';
  const modeLabel = appt.visit_mode === 'video' ? 'video' : 'in-person';
  const when = formatSlot(appt.scheduled_at, providerRes.data?.timezone || 'Africa/Lagos');
  const title = 'New appointment request';
  const body = `${patientName} requested a ${modeLabel} visit for ${when}`;

  await admin.from('notifications').upsert(
    {
      user_id: doctorUserId,
      title,
      body,
      href: '/provider/schedule',
      kind: 'booking',
      dedupe_key: `booking:${appt.id}`,
      data: { href: '/provider/schedule', appointmentId: appt.id, kind: 'booking' },
    },
    { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }
  );

  const { data: tokenRows, error: tokenErr } = await admin
    .from('push_tokens')
    .select('expo_push_token')
    .eq('user_id', doctorUserId)
    .eq('is_active', true);

  if (tokenErr) return json({ error: tokenErr.message }, 500);
  const tokens = (tokenRows ?? []).map((r) => r.expo_push_token).filter(Boolean);
  if (tokens.length === 0) return json({ sent: 0, reason: 'no_active_tokens' });

  const messages = tokens.map((to) => ({
    to,
    title,
    body,
    data: { href: '/provider/schedule', appointmentId: appt.id, kind: 'booking' },
    sound: 'nneka_notification.wav' as const,
    channelId: 'bookings',
    priority: 'high' as const,
  }));

  const expoRes = await fetch(EXPO_SEND, {
    method: 'POST',
    headers: expoHeaders(),
    body: JSON.stringify(messages),
  });

  if (!expoRes.ok) {
    const text = await expoRes.text();
    return json({ error: `Expo Push API error (${expoRes.status}): ${text}` }, 502);
  }

  const payload = (await expoRes.json()) as { data?: ExpoTicket[] };
  const tickets = payload.data ?? [];
  const deadTokens: string[] = [];

  tickets.forEach((ticket, i) => {
    if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
      const dead = tokens[i];
      if (dead) deadTokens.push(dead);
    }
  });

  if (deadTokens.length > 0) {
    await admin
      .from('push_tokens')
      .update({ is_active: false })
      .in('expo_push_token', deadTokens);
  }

  return json({ sent: tokens.length, deactivated: deadTokens.length });
});
