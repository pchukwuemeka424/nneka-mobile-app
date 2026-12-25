import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { CareConnection, Hospital, Provider } from '@/types/database';

export async function searchHospitals(query?: string): Promise<Hospital[]> {
  if (!isSupabaseConfigured) return [];
  let request = supabase.from('hospitals').select('*').eq('is_active', true).limit(40);
  if (query?.trim()) {
    request = request.or(
      `name.ilike.%${query.trim()}%,city.ilike.%${query.trim()}%,state.ilike.%${query.trim()}%`
    );
  }
  const { data, error } = await request.order('name');
  if (error) throw error;
  return data ?? [];
}

export async function searchMaternityFacilities(input?: {
  query?: string;
  requireCapability?: string;
}): Promise<Hospital[]> {
  const hospitals = await searchHospitals(input?.query);
  if (!input?.requireCapability) return hospitals;
  return hospitals.filter((h) => (h.capabilities ?? []).includes(input.requireCapability!));
}

export async function getHospital(id: string): Promise<Hospital | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('hospitals').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function findByConnectionCode(code: string): Promise<{
  hospital?: Hospital;
  provider?: Provider;
}> {
  assertConfigured();
  const normalized = code.trim().toUpperCase();

  const { data: hospital } = await supabase
    .from('hospitals')
    .select('*')
    .eq('connection_code', normalized)
    .maybeSingle();
  if (hospital) return { hospital };

  const { data: provider } = await supabase
    .from('providers')
    .select('*')
    .eq('connection_code', normalized)
    .maybeSingle();
  if (provider) return { provider };

  return {};
}

export async function listConnections(userId: string): Promise<CareConnection[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('care_connections')
    .select('*')
    .eq('mother_user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function connectWithCode(input: {
  userId: string;
  code: string;
}): Promise<CareConnection> {
  assertConfigured();
  const found = await findByConnectionCode(input.code);
  if (!found.hospital && !found.provider) {
    throw new Error('No hospital or doctor found for that code.');
  }

  const { data, error } = await supabase
    .from('care_connections')
    .insert({
      mother_user_id: input.userId,
      hospital_id: found.hospital?.id ?? found.provider?.hospital_id ?? null,
      provider_id: found.provider?.id ?? null,
      status: 'active',
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function revokeConnection(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('care_connections')
    .update({ status: 'revoked' })
    .eq('id', id);
  if (error) throw error;
}

export async function updateConnectionSharing(input: {
  id: string;
  shareCheckIns?: boolean;
  shareAppointments?: boolean;
  sharePregnancy?: boolean;
}): Promise<CareConnection> {
  assertConfigured();
  const { data, error } = await supabase
    .from('care_connections')
    .update({
      share_check_ins: input.shareCheckIns,
      share_appointments: input.shareAppointments,
      share_pregnancy: input.sharePregnancy,
    })
    .eq('id', input.id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export function formatCapabilities(capabilities: string[] | null | undefined): string {
  if (!capabilities?.length) return 'General care';
  return capabilities
    .map((c) =>
      c
        .replace(/_/g, ' ')
        .replace(/\bc section\b/i, 'C-section')
        .replace(/\bnicu\b/i, 'NICU')
    )
    .join(' · ');
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}
