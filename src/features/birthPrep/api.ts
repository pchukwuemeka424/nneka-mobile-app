import {
  DEFAULT_BAG_CHECKLIST,
  DEFAULT_DOCS_CHECKLIST,
  type ChecklistItem,
} from '@/content/birthPrepDefaults';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { BirthPreparednessPlan, Json } from '@/types/database';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}

function asChecklist(value: Json | null | undefined, fallback: ChecklistItem[]): ChecklistItem[] {
  if (!Array.isArray(value)) return fallback.map((item) => ({ ...item }));
  return value
    .map((raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as Record<string, unknown>;
      if (typeof item.id !== 'string' || typeof item.label !== 'string') return null;
      return { id: item.id, label: item.label, done: Boolean(item.done) };
    })
    .filter((item): item is ChecklistItem => Boolean(item));
}

export function parseBirthPrepChecklists(plan: BirthPreparednessPlan | null): {
  bag: ChecklistItem[];
  docs: ChecklistItem[];
} {
  return {
    bag: asChecklist(plan?.bag_checklist, DEFAULT_BAG_CHECKLIST),
    docs: asChecklist(plan?.docs_checklist, DEFAULT_DOCS_CHECKLIST),
  };
}

export async function getBirthPrepPlan(pregnancyId: string): Promise<BirthPreparednessPlan | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('birth_preparedness_plans')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertBirthPrepPlan(input: {
  userId: string;
  pregnancyId: string;
  preferredHospitalId?: string | null;
  backupHospitalId?: string | null;
  escortName?: string | null;
  escortPhone?: string | null;
  transportNotes?: string | null;
  dayPlan?: string | null;
  nightPlan?: string | null;
  bagChecklist?: ChecklistItem[];
  docsChecklist?: ChecklistItem[];
  moneyReady?: boolean;
}): Promise<BirthPreparednessPlan> {
  assertConfigured();
  const { data, error } = await supabase
    .from('birth_preparedness_plans')
    .upsert(
      {
        user_id: input.userId,
        pregnancy_id: input.pregnancyId,
        preferred_hospital_id: input.preferredHospitalId ?? null,
        backup_hospital_id: input.backupHospitalId ?? null,
        escort_name: input.escortName ?? null,
        escort_phone: input.escortPhone ?? null,
        transport_notes: input.transportNotes ?? null,
        day_plan: input.dayPlan ?? null,
        night_plan: input.nightPlan ?? null,
        bag_checklist: (input.bagChecklist ?? DEFAULT_BAG_CHECKLIST) as unknown as Json,
        docs_checklist: (input.docsChecklist ?? DEFAULT_DOCS_CHECKLIST) as unknown as Json,
        money_ready: input.moneyReady ?? false,
      },
      { onConflict: 'pregnancy_id' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data;
}
