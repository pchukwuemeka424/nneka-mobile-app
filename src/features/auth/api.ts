import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import {
  isValidNigeriaPhone,
  mapAuthError,
  normalizeNigeriaPhone,
  phoneAsAuthEmail,
} from '@/lib/auth/phone';

type RegisterMotherResponse = {
  ok?: boolean;
  userId?: string | null;
  email?: string;
  error?: string;
};

export async function signUpMother(input: {
  phone: string;
  password: string;
  fullName: string;
}) {
  assertConfigured();
  const phone = normalizeNigeriaPhone(input.phone);
  if (!isValidNigeriaPhone(phone)) {
    throw new Error('Enter a valid Nigerian phone number (e.g. 0803 000 0000).');
  }
  if (input.password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const fullName = input.fullName.trim();
  const email = phoneAsAuthEmail(phone);

  try {
    // Create confirmed user via Edge Function (avoids email confirmation + SMS).
    const { data, error } = await supabase.functions.invoke<RegisterMotherResponse>(
      'register-mother',
      {
        body: { phone, password: input.password, fullName },
      }
    );

    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    if (!data?.ok) throw new Error('Could not create account.');

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: data.email || email,
      password: input.password,
    });
    if (signInError) throw signInError;

    return { userId: data.userId ?? null };
  } catch (e) {
    throw new Error(mapAuthError(e));
  }
}

/** Phone number + password login (no SMS). */
export async function signIn(phone: string, password: string) {
  assertConfigured();
  const normalized = normalizeNigeriaPhone(phone);
  if (!isValidNigeriaPhone(normalized)) {
    throw new Error('Enter a valid Nigerian phone number (e.g. 0803 000 0000).');
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: phoneAsAuthEmail(normalized),
      password,
    });
    if (error) throw error;
    return data;
  } catch (e) {
    throw new Error(mapAuthError(e));
  }
}

export async function updateProfile(input: {
  userId: string;
  fullName?: string;
  phone?: string;
  dateOfBirth?: string;
  onboardingCompleted?: boolean;
}) {
  assertConfigured();
  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: input.fullName,
      phone: input.phone,
      date_of_birth: input.dateOfBirth,
      onboarding_completed: input.onboardingCompleted,
    })
    .eq('id', input.userId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to `.env`'
    );
  }
}
