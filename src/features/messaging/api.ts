import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type {
  MessageChannel,
  MessageOutbox,
  NotificationPreferences,
} from '@/types/database';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}

export async function getNotificationPreferences(
  userId: string
): Promise<NotificationPreferences | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertNotificationPreferences(input: {
  userId: string;
  weeklyUpdates?: boolean;
  appointmentReminders?: boolean;
  smsBridge?: boolean;
  whatsappBridge?: boolean;
  preferredLanguage?: string;
  omugwoReminders?: boolean;
  babyCareReminders?: boolean;
  cycleReminders?: boolean;
  checkinReminders?: boolean;
  birthPrepReminders?: boolean;
  ancReminders?: boolean;
  postpartumMoodReminders?: boolean;
  dailyPregnancyUpdates?: boolean;
  kickReminders?: boolean;
  labourPrepReminders?: boolean;
  warmMessages?: boolean;
  pregnancyTimelineReminders?: boolean;
  babyWeeklyUpdates?: boolean;
}): Promise<NotificationPreferences> {
  assertConfigured();
  // Omitted fields keep their stored value (or the column default on first insert).
  const row = Object.fromEntries(
    Object.entries({
      weekly_updates: input.weeklyUpdates,
      appointment_reminders: input.appointmentReminders,
      sms_bridge: input.smsBridge,
      whatsapp_bridge: input.whatsappBridge,
      preferred_language: input.preferredLanguage,
      omugwo_reminders: input.omugwoReminders,
      baby_care_reminders: input.babyCareReminders,
      cycle_reminders: input.cycleReminders,
      checkin_reminders: input.checkinReminders,
      birth_prep_reminders: input.birthPrepReminders,
      anc_reminders: input.ancReminders,
      postpartum_mood_reminders: input.postpartumMoodReminders,
      daily_pregnancy_updates: input.dailyPregnancyUpdates,
      kick_reminders: input.kickReminders,
      labour_prep_reminders: input.labourPrepReminders,
      warm_messages: input.warmMessages,
      pregnancy_timeline_reminders: input.pregnancyTimelineReminders,
      baby_weekly_updates: input.babyWeeklyUpdates,
    }).filter(([, value]) => value !== undefined)
  );
  const { data, error } = await supabase
    .from('notification_preferences')
    .upsert({ user_id: input.userId, ...row })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function queueBridgeMessage(input: {
  userId: string;
  channel: MessageChannel;
  purpose: string;
  targetPhone: string;
  body: string;
}): Promise<{ message: MessageOutbox; status: string; deliveryLog: unknown }> {
  assertConfigured();
  const { data, error } = await supabase
    .from('message_outbox')
    .insert({
      user_id: input.userId,
      channel: input.channel,
      purpose: input.purpose,
      target_phone: input.targetPhone,
      body: input.body,
      status: 'pending',
      delivery_log: [],
    })
    .select('*')
    .single();
  if (error) throw error;

  try {
    const { data: fnData, error: fnError } = await supabase.functions.invoke('message-bridge', {
      body: { messageId: data.id },
    });
    if (fnError) {
      await supabase
        .from('message_outbox')
        .update({
          status: 'failed',
          delivery_log: [{ channel: input.channel, ok: false, error: fnError.message }],
        })
        .eq('id', data.id);
      return { message: data, status: 'failed', deliveryLog: [{ error: fnError.message }] };
    }
    return {
      message: data,
      status: (fnData?.status as string) ?? 'sent',
      deliveryLog: fnData?.deliveryLog ?? [],
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Delivery unavailable';
    await supabase
      .from('message_outbox')
      .update({
        status: 'failed',
        delivery_log: [{ channel: input.channel, ok: false, error: message }],
      })
      .eq('id', data.id);
    return { message: data, status: 'failed', deliveryLog: [{ error: message }] };
  }
}

export async function listRecentMessages(userId: string, limit = 8): Promise<MessageOutbox[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('message_outbox')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}
