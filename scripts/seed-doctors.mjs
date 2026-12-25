#!/usr/bin/env node
/**
 * Seeds demo doctor accounts that sign in on the normal phone + password screen.
 * Usage:
 *   SUPABASE_SERVICE_ROLE_KEY=... DOCTOR_SEED_PASSWORD=... node scripts/seed-doctors.mjs
 *
 * Reads EXPO_PUBLIC_SUPABASE_URL from .env when not set in the environment.
 * The service-role key must only ever live in your shell, never in the app or .env
 * values prefixed with EXPO_PUBLIC_. Safe to re-run: existing accounts are updated,
 * passwords are only reset with --reset-passwords.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createClient } from '@supabase/supabase-js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadDotEnv() {
  try {
    for (const line of readFileSync(path.join(root, '.env'), 'utf8').split('\n')) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && process.env[match[1]] === undefined) {
        process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
      }
    }
  } catch {
    // .env is optional
  }
}

loadDotEnv();

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DOCTOR_SEED_PASSWORD;
const resetPasswords = process.argv.includes('--reset-passwords');

if (!url || !serviceRoleKey) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}
if (!password || password.length < 8) {
  console.error('Set DOCTOR_SEED_PASSWORD (at least 8 characters).');
  process.exit(1);
}

/** Same identity mapping as src/lib/auth/phone.ts phoneAsAuthEmail. */
function phoneAsAuthEmail(e164) {
  return `nneka.${e164.replace(/\D/g, '')}@test.com`;
}

const WEEKDAYS = [1, 2, 3, 4, 5];

const DOCTORS = [
  {
    slug: 'AMAKA',
    phone: '+2347000000001',
    fullName: 'Dr. Amaka Okafor',
    specialty: 'OB/GYN',
    clinic: 'Nneka Maternal Clinic',
    city: 'Lagos',
    languages: ['English', 'Igbo'],
    bio: 'Antenatal care, high-risk pregnancy monitoring, and birth planning.',
    priceNaira: 20000,
    slotMinutes: 30,
    visitModes: ['in_person', 'video'],
    hours: [
      ...WEEKDAYS.map((weekday) => ({ weekday, start: '09:00', end: '13:00' })),
      ...WEEKDAYS.map((weekday) => ({ weekday, start: '14:00', end: '17:00' })),
    ],
  },
  {
    slug: 'ZAINAB',
    phone: '+2347000000002',
    fullName: 'Dr. Zainab Bello',
    specialty: 'OB/GYN',
    clinic: 'Abuja Women & Child Centre',
    city: 'Abuja',
    languages: ['English', 'Hausa'],
    bio: 'Routine antenatal visits, ultrasound review, and postnatal recovery.',
    priceNaira: 18000,
    slotMinutes: 45,
    visitModes: ['in_person', 'video'],
    hours: WEEKDAYS.map((weekday) => ({ weekday, start: '10:00', end: '16:00' })),
  },
  {
    slug: 'FUNKE',
    phone: '+2347000000003',
    fullName: 'Funke Adeyemi, RM',
    specialty: 'Midwife',
    clinic: 'SafeMother Midwifery Care',
    city: 'Lagos',
    languages: ['English', 'Yoruba', 'Pidgin'],
    bio: 'Birth preparation, breastfeeding support, and newborn care guidance.',
    priceNaira: 10000,
    slotMinutes: 30,
    visitModes: ['in_person', 'video'],
    hours: [
      ...WEEKDAYS.map((weekday) => ({ weekday, start: '08:00', end: '14:00' })),
      { weekday: 6, start: '10:00', end: '13:00' },
    ],
  },
  {
    slug: 'CHINEDU',
    phone: '+2347000000004',
    fullName: 'Dr. Chinedu Eze',
    specialty: 'Pediatrician',
    clinic: 'FirstSteps Children Clinic',
    city: 'Enugu',
    languages: ['English', 'Igbo'],
    bio: 'Newborn checkups, immunisation schedules, and early infant growth.',
    priceNaira: 15000,
    slotMinutes: 30,
    visitModes: ['in_person'],
    hours: WEEKDAYS.map((weekday) => ({ weekday, start: '09:00', end: '15:00' })),
  },
  {
    slug: 'AMINA',
    phone: '+2347000000005',
    fullName: 'Amina Yusuf, RM',
    specialty: 'Midwife',
    clinic: 'Kano Family Health Hub',
    city: 'Kano',
    languages: ['English', 'Hausa'],
    bio: 'Antenatal nutrition, malaria prevention, and Omugwo postnatal support.',
    priceNaira: 8000,
    slotMinutes: 60,
    visitModes: ['video'],
    hours: [1, 3, 5].map((weekday) => ({ weekday, start: '12:00', end: '18:00' })),
  },
];

const admin = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUsersByEmail() {
  const byEmail = new Map();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const user of data.users) if (user.email) byEmail.set(user.email.toLowerCase(), user);
    if (data.users.length < 1000) break;
  }
  return byEmail;
}

async function ensureUser(doc, existing) {
  const email = phoneAsAuthEmail(doc.phone);
  const found = existing.get(email);
  if (found) {
    const { error } = await admin.auth.admin.updateUserById(found.id, {
      app_metadata: { ...found.app_metadata, role: 'provider' },
      user_metadata: { ...found.user_metadata, full_name: doc.fullName, phone: doc.phone },
      ...(resetPasswords ? { password } : {}),
    });
    if (error) throw error;
    return { id: found.id, created: false };
  }
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: 'provider' },
    user_metadata: { full_name: doc.fullName, phone: doc.phone },
  });
  if (error) throw error;
  return { id: data.user.id, created: true };
}

async function seedDoctor(doc, existing) {
  const { id: userId, created } = await ensureUser(doc, existing);

  const { error: profileError } = await admin
    .from('profiles')
    .upsert({
      id: userId,
      role: 'provider',
      full_name: doc.fullName,
      phone: doc.phone,
      onboarding_completed: true,
    });
  if (profileError) throw profileError;

  const { data: provider, error: providerError } = await admin
    .from('providers')
    .upsert(
      {
        user_id: userId,
        full_name: doc.fullName,
        specialty: doc.specialty,
        clinic_name: doc.clinic,
        city: doc.city,
        languages: doc.languages,
        bio: doc.bio,
        price_kobo: doc.priceNaira * 100,
        currency: 'NGN',
        slot_minutes: doc.slotMinutes,
        visit_modes: doc.visitModes,
        connection_code: `DR-${doc.slug}`,
        is_verified: true,
        is_bookable: true,
      },
      { onConflict: 'user_id' }
    )
    .select('id')
    .single();
  if (providerError) throw providerError;

  const { error: clearError } = await admin
    .from('provider_availability')
    .delete()
    .eq('provider_id', provider.id);
  if (clearError) throw clearError;

  const { error: hoursError } = await admin.from('provider_availability').insert(
    doc.hours.map((h) => ({
      provider_id: provider.id,
      weekday: h.weekday,
      start_time: h.start,
      end_time: h.end,
    }))
  );
  if (hoursError) throw hoursError;

  return created;
}

const existing = await findUsersByEmail();
for (const doc of DOCTORS) {
  const created = await seedDoctor(doc, existing);
  const localPhone = `0${doc.phone.slice(4)}`;
  console.log(
    `${created ? 'created' : 'updated'}  ${doc.fullName.padEnd(20)} login: ${localPhone}  ₦${doc.priceNaira.toLocaleString()}`
  );
}
console.log(
  resetPasswords
    ? 'All doctors sign in with their phone number and DOCTOR_SEED_PASSWORD.'
    : 'New doctors sign in with DOCTOR_SEED_PASSWORD; existing passwords were kept (use --reset-passwords).'
);
