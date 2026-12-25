import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import {
  clampCycleLength,
  clampPeriodLength,
} from '@/lib/cycle/calculations';
import { predictionToRow, type CyclePrediction as EnginePrediction } from '@/lib/cycle/engine';
import type { SexualActivityDetails, SexualActivityEntry } from '@/lib/cycle/pregnancyAwareness';
import type { SafetyResult } from '@/lib/cycle/safety';
import type {
  CycleDayLog,
  CycleHealthReport,
  CycleReportShare,
  Database,
  CyclePrediction,
  CycleSettings,
  CycleSymptom,
  DischargeType,
  EducationalContent,
  FlowIntensity,
  Json,
  MenstrualCycle,
  MenstrualProfile,
  NotificationPreferences,
  OvulationTestResult,
  PeriodLog,
  PeriodLogRevision,
  PregnancyTestResult,
  SexDrive,
  SymptomCategory,
  SymptomHistoryRow,
} from '@/types/database';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}

// ---------------------------------------------------------------------------
// Legacy cycle_settings (kept for backwards compatibility)
// ---------------------------------------------------------------------------

export async function getCycleSettings(userId: string): Promise<CycleSettings | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('cycle_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertCycleSettings(input: {
  userId: string;
  averageCycleLength: number;
  averagePeriodLength: number;
}): Promise<CycleSettings> {
  assertConfigured();
  const { data, error } = await supabase
    .from('cycle_settings')
    .upsert(
      {
        user_id: input.userId,
        average_cycle_length: clampCycleLength(input.averageCycleLength),
        average_period_length: clampPeriodLength(input.averagePeriodLength),
      },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Menstrual profile
// ---------------------------------------------------------------------------

export async function getMenstrualProfile(userId: string): Promise<MenstrualProfile | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('menstrual_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type MenstrualProfilePatch = Partial<
  Omit<MenstrualProfile, 'user_id' | 'created_at' | 'updated_at'>
>;

export async function upsertMenstrualProfile(
  userId: string,
  patch: MenstrualProfilePatch
): Promise<MenstrualProfile> {
  assertConfigured();
  const { data, error } = await supabase
    .from('menstrual_profiles')
    .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Period logs (soft delete; revisions are kept by a database trigger)
// ---------------------------------------------------------------------------

export async function listPeriodLogs(userId: string, limit = 60): Promise<PeriodLog[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('period_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('start_date', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function startPeriod(input: {
  userId: string;
  startDate: string;
  endDate?: string | null;
  notes?: string | null;
}): Promise<PeriodLog> {
  assertConfigured();
  const { data, error } = await supabase
    .from('period_logs')
    .upsert(
      {
        user_id: input.userId,
        start_date: input.startDate,
        end_date: input.endDate ?? null,
        notes: input.notes ?? null,
        is_deleted: false,
      },
      { onConflict: 'user_id,start_date' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

/** @deprecated use startPeriod */
export const addPeriodLog = startPeriod;

export async function updatePeriodLog(
  id: string,
  patch: { startDate?: string; endDate?: string | null; notes?: string | null }
): Promise<PeriodLog> {
  assertConfigured();
  const update: { start_date?: string; end_date?: string | null; notes?: string | null } = {};
  if (patch.startDate !== undefined) update.start_date = patch.startDate;
  if (patch.endDate !== undefined) update.end_date = patch.endDate;
  if (patch.notes !== undefined) update.notes = patch.notes;
  const { data, error } = await supabase
    .from('period_logs')
    .update(update)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

/** Soft delete: the entry disappears from predictions but history is preserved. */
export async function deletePeriodLog(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('period_logs')
    .update({ is_deleted: true })
    .eq('id', id);
  if (error) throw error;
}

export async function listPeriodRevisions(userId: string, limit = 50): Promise<PeriodLogRevision[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('period_log_revisions')
    .select('*')
    .eq('user_id', userId)
    .order('changed_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function listMenstrualCycles(userId: string): Promise<MenstrualCycle[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('menstrual_cycles')
    .select('*')
    .eq('user_id', userId)
    .order('start_date', { ascending: false })
    .limit(36);
  if (error) throw error;
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Daily logs + symptoms
// ---------------------------------------------------------------------------

export type DayLogWithSymptoms = CycleDayLog & { symptoms: CycleSymptom[] };

export async function listDayLogs(
  userId: string,
  fromDate: string,
  toDate: string
): Promise<DayLogWithSymptoms[]> {
  if (!isSupabaseConfigured) return [];
  const logs = await supabase
    .from('cycle_day_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('log_date', fromDate)
    .lte('log_date', toDate)
    .order('log_date', { ascending: false });
  if (logs.error) throw logs.error;
  const ids = (logs.data ?? []).map((l) => l.id);
  if (ids.length === 0) return [];
  const symptoms = await supabase.from('cycle_symptoms').select('*').in('day_log_id', ids);
  if (symptoms.error) throw symptoms.error;
  const byLog = new Map<string, CycleSymptom[]>();
  for (const s of symptoms.data ?? []) {
    const list = byLog.get(s.day_log_id) ?? [];
    list.push(s);
    byLog.set(s.day_log_id, list);
  }
  return (logs.data ?? []).map((l) => ({ ...l, symptoms: byLog.get(l.id) ?? [] }));
}

export async function getDayLog(userId: string, date: string): Promise<DayLogWithSymptoms | null> {
  const list = await listDayLogs(userId, date, date);
  return list[0] ?? null;
}

export type SaveDayLogInput = {
  userId: string;
  date: string;
  flow?: FlowIntensity | null;
  painLevel?: number | null;
  mood?: number | null;
  energy?: number | null;
  notes?: string | null;
  discharge?: DischargeType | null;
  pregnancyTest?: PregnancyTestResult | null;
  ovulationTest?: OvulationTestResult | null;
  sexDrive?: SexDrive | null;
  sleepHours?: number | null;
  waterGlasses?: number | null;
  weightKg?: number | null;
  bbtCelsius?: number | null;
  symptoms: { code: string; category: SymptomCategory; severity: number }[];
};

export async function saveDayLog(input: SaveDayLogInput): Promise<DayLogWithSymptoms> {
  assertConfigured();
  const { data: log, error } = await supabase
    .from('cycle_day_logs')
    .upsert(
      {
        user_id: input.userId,
        log_date: input.date,
        flow: input.flow ?? null,
        pain_level: input.painLevel ?? null,
        mood: input.mood ?? null,
        energy: input.energy ?? null,
        notes: input.notes?.trim() ? input.notes.trim() : null,
        discharge: input.discharge ?? null,
        pregnancy_test: input.pregnancyTest ?? null,
        ovulation_test: input.ovulationTest ?? null,
        sex_drive: input.sexDrive ?? null,
        sleep_hours: input.sleepHours ?? null,
        water_glasses: input.waterGlasses ?? null,
        weight_kg: input.weightKg ?? null,
        bbt_celsius: input.bbtCelsius ?? null,
      },
      { onConflict: 'user_id,log_date' }
    )
    .select('*')
    .single();
  if (error) throw error;

  const { error: delError } = await supabase.from('cycle_symptoms').delete().eq('day_log_id', log.id);
  if (delError) throw delError;

  let symptoms: CycleSymptom[] = [];
  if (input.symptoms.length > 0) {
    const { data, error: insError } = await supabase
      .from('cycle_symptoms')
      .insert(
        input.symptoms.map((s) => ({
          user_id: input.userId,
          day_log_id: log.id,
          symptom_code: s.code,
          category: s.category,
          severity: Math.min(3, Math.max(1, Math.round(s.severity))),
        }))
      )
      .select('*');
    if (insError) throw insError;
    symptoms = data ?? [];
  }
  return { ...log, symptoms };
}

export async function deleteDayLog(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('cycle_day_logs').delete().eq('id', id);
  if (error) throw error;
}

export async function listSymptomHistory(userId: string, sinceDate: string): Promise<SymptomHistoryRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('symptom_history')
    .select('*')
    .eq('user_id', userId)
    .gte('log_date', sinceDate)
    .order('log_date', { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Predictions (append-only snapshots)
// ---------------------------------------------------------------------------

export async function getCurrentPrediction(userId: string): Promise<CyclePrediction | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('cycle_predictions')
    .select('*')
    .eq('user_id', userId)
    .is('superseded_at', null)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function recordPrediction(prediction: EnginePrediction): Promise<CyclePrediction> {
  assertConfigured();
  const { data, error } = await supabase.rpc('record_cycle_prediction', {
    p: predictionToRow(prediction) as unknown as Json,
  });
  if (error) throw error;
  return data as CyclePrediction;
}

// ---------------------------------------------------------------------------
// Delayed-period assessments (encrypted server-side)
// ---------------------------------------------------------------------------

export async function saveCycleAssessment(input: {
  answers: Record<string, string>;
  guidanceCodes: string[];
  daysLate: number | null;
}): Promise<string> {
  assertConfigured();
  const { data, error } = await supabase.rpc('save_cycle_assessment', {
    p_answers: input.answers as Json,
    p_guidance_codes: input.guidanceCodes,
    p_days_late: input.daysLate,
  });
  if (error) throw error;
  return data as string;
}

export async function listCycleAssessments() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_cycle_assessments', {});
  if (error) throw error;
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Sexual activity (encrypted, RPC-only)
// ---------------------------------------------------------------------------

export async function listSexualActivity(limit = 100): Promise<SexualActivityEntry[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_sexual_activity', { p_limit: limit });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    activity_date: row.activity_date,
    details: (row.details ?? {}) as SexualActivityDetails,
  }));
}

function cleanDetails(details: SexualActivityDetails): Json {
  const out: Record<string, Json> = {};
  for (const [k, v] of Object.entries(details)) {
    if (v === undefined || v === null || v === '') continue;
    out[k] = v as Json;
  }
  return out;
}

export async function logSexualActivity(date: string, details: SexualActivityDetails): Promise<string> {
  assertConfigured();
  const { data, error } = await supabase.rpc('log_sexual_activity', {
    p_activity_date: date,
    p_details: cleanDetails(details),
  });
  if (error) throw error;
  return data as string;
}

export async function updateSexualActivity(
  id: string,
  date: string,
  details: SexualActivityDetails
): Promise<void> {
  assertConfigured();
  const { error } = await supabase.rpc('update_sexual_activity', {
    p_id: id,
    p_activity_date: date,
    p_details: cleanDetails(details),
  });
  if (error) throw error;
}

export async function deleteSexualActivity(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.rpc('delete_sexual_activity', { p_id: id });
  if (error) throw error;
}

export async function deleteAllSexualActivity(): Promise<number> {
  assertConfigured();
  const { data, error } = await supabase.rpc('delete_all_sexual_activity', {});
  if (error) throw error;
  return (data as number) ?? 0;
}

// ---------------------------------------------------------------------------
// Educational content
// ---------------------------------------------------------------------------

export async function listEducationalContent(locale = 'en'): Promise<EducationalContent[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('educational_content')
    .select('*')
    .in('locale', locale === 'en' ? ['en'] : [locale, 'en'])
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Notification preferences (extends existing table)
// ---------------------------------------------------------------------------

export type CycleNotificationPatch = Partial<
  Pick<
    NotificationPreferences,
    | 'cycle_reminders'
    | 'cycle_mode'
    | 'cycle_categories'
    | 'quiet_hours_start'
    | 'quiet_hours_end'
    | 'paused_until'
    | 'timezone'
    | 'show_sensitive_previews'
    | 'preferred_send_time'
  >
>;

export async function updateCycleNotificationPreferences(
  userId: string,
  patch: CycleNotificationPatch
): Promise<NotificationPreferences> {
  assertConfigured();
  const { data, error } = await supabase
    .from('notification_preferences')
    .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Mood diary (writes only mood fields so day-log flow/symptoms/notes are kept)
// ---------------------------------------------------------------------------

export async function saveMoodEntry(input: {
  userId: string;
  date: string;
  mood: number | null;
  energy: number | null;
  moodTags: string[];
  moodNote: string | null;
}): Promise<CycleDayLog> {
  assertConfigured();
  const { data, error } = await supabase
    .from('cycle_day_logs')
    .upsert(
      {
        user_id: input.userId,
        log_date: input.date,
        mood: input.mood,
        energy: input.energy,
        mood_tags: input.moodTags,
        mood_note: input.moodNote?.trim() ? input.moodNote.trim() : null,
      },
      { onConflict: 'user_id,log_date' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Health reports + doctor sharing
// ---------------------------------------------------------------------------

export async function listCycleReports(userId: string): Promise<CycleHealthReport[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('cycle_health_reports')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return data ?? [];
}

export async function createCycleReport(input: {
  userId: string;
  months: 3 | 6;
  rangeStart: string;
  rangeEnd: string;
  summary: Json;
}): Promise<CycleHealthReport> {
  assertConfigured();
  const { data, error } = await supabase
    .from('cycle_health_reports')
    .insert({
      user_id: input.userId,
      period_months: input.months,
      range_start: input.rangeStart,
      range_end: input.rangeEnd,
      summary: input.summary,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCycleReport(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('cycle_health_reports').delete().eq('id', id);
  if (error) throw error;
}

export type ConnectedProvider = { providerId: string; name: string; specialty: string | null };

export async function listConnectedProviders(userId: string): Promise<ConnectedProvider[]> {
  if (!isSupabaseConfigured) return [];
  const { data: conns, error } = await supabase
    .from('care_connections')
    .select('provider_id')
    .eq('mother_user_id', userId)
    .eq('status', 'active')
    .not('provider_id', 'is', null);
  if (error) throw error;
  const ids = Array.from(new Set((conns ?? []).map((c) => c.provider_id).filter((x): x is string => !!x)));
  if (!ids.length) return [];
  const { data: providers, error: pError } = await supabase
    .from('providers')
    .select('id, full_name, specialty')
    .in('id', ids);
  if (pError) throw pError;
  return (providers ?? []).map((p) => ({ providerId: p.id, name: p.full_name, specialty: p.specialty }));
}

export async function listReportShares(userId: string): Promise<CycleReportShare[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('cycle_report_shares')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function shareCycleReport(input: {
  userId: string;
  reportId: string;
  providerId: string;
  days?: number;
}): Promise<CycleReportShare> {
  assertConfigured();
  const days = Math.min(90, Math.max(1, input.days ?? 30));
  // A revoked share for the same provider is replaced by a fresh one.
  await supabase
    .from('cycle_report_shares')
    .delete()
    .eq('report_id', input.reportId)
    .eq('provider_id', input.providerId)
    .not('revoked_at', 'is', null);
  const { data, error } = await supabase
    .from('cycle_report_shares')
    .insert({
      report_id: input.reportId,
      user_id: input.userId,
      provider_id: input.providerId,
      expires_at: new Date(Date.now() + days * 86_400_000).toISOString(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function revokeReportShare(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('cycle_report_shares')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export type SharedCycleReport = Database['public']['Functions']['list_shared_cycle_reports']['Returns'][number];

/** Provider view: reports patients have actively shared with the signed-in clinician. */
export async function listSharedCycleReports(): Promise<SharedCycleReport[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_shared_cycle_reports', {});
  if (error) throw error;
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Ask Nneka (curated knowledge base Edge Function; questions are not stored)
// ---------------------------------------------------------------------------

export type AskNnekaAnswer = {
  title: string;
  body: string;
  bullets?: string[];
  links?: { label: string; href: string }[];
};

export type AskNnekaResponse = {
  safety: SafetyResult | null;
  answer: AskNnekaAnswer | null;
  alsoRelevant: { title: string; body: string } | null;
  related: { slug: string; title: string; summary: string }[];
  suggestions: string[];
  contextUsed: boolean;
  consented: boolean;
  disclaimer: string;
};

export type AskNnekaHistoryTurn = {
  role: 'user' | 'assistant';
  text: string;
};

export type NnekaLanguage = 'en' | 'pcm';

export const NNEKA_LANGUAGES: { code: NnekaLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'pcm', label: 'Pidgin' },
];

export async function askNneka(
  question: string,
  history: AskNnekaHistoryTurn[] = [],
  language: NnekaLanguage = 'en',
): Promise<AskNnekaResponse> {
  assertConfigured();
  const { data, error } = await supabase.functions.invoke<AskNnekaResponse>('ask-nneka', {
    body: { question, history, language },
  });
  if (error) throw error;
  if (!data) throw new Error('No answer returned.');
  return data;
}

export type AskNnekaVoiceResponse = {
  transcript: string;
  response: AskNnekaResponse;
  audioBase64: string | null;
  errorCode?: 'stt_unavailable' | 'stt_failed' | 'no_speech';
  errorMessage?: string;
};

export async function askNnekaVoice(
  audioBase64: string,
  format: 'm4a' | 'webm',
  history: AskNnekaHistoryTurn[] = [],
  language: NnekaLanguage = 'en',
): Promise<AskNnekaVoiceResponse> {
  assertConfigured();
  const { data, error } = await supabase.functions.invoke<AskNnekaVoiceResponse>('ask-nneka-voice', {
    body: { audioBase64, format, history, language },
  });
  if (error) throw error;
  if (!data) throw new Error('No voice response returned.');
  return data;
}

export async function synthesiseNnekaVoice(text: string): Promise<string | null> {
  assertConfigured();
  const { data, error } = await supabase.functions.invoke<{ audioBase64?: string | null }>('ask-nneka-voice', {
    body: { text },
  });
  if (error || !data?.audioBase64) return null;
  return data.audioBase64;
}

export type FeelingInsightRequest = {
  date: string;
  mood: number | null;
  moodLabel: string | null;
  energy: number | null;
  energyLabel: string | null;
  symptoms: string[];
  notes: string | null;
  phase: string | null;
  cycleDay: number | null;
  isLate: boolean;
  daysLate: number | null;
};

export type FeelingInsightResponse = {
  summary: string;
  whatToExpect: string[];
  tips: string[];
  seekCareNote: string | null;
  disclaimer: string;
};

export async function analyseDailyFeeling(
  input: FeelingInsightRequest
): Promise<FeelingInsightResponse> {
  assertConfigured();
  const { data, error } = await supabase.functions.invoke<FeelingInsightResponse>(
    'cycle-feeling-insight',
    { body: input }
  );
  if (error) throw error;
  if (!data) throw new Error('No insight returned.');
  return data;
}

// ---------------------------------------------------------------------------
// Data rights
// ---------------------------------------------------------------------------

export async function exportCycleData(): Promise<Json> {
  assertConfigured();
  const { data, error } = await supabase.rpc('export_cycle_data', {});
  if (error) throw error;
  return data as Json;
}

export async function deleteCycleData(): Promise<void> {
  assertConfigured();
  const { error } = await supabase.rpc('delete_cycle_data', {});
  if (error) throw error;
}
