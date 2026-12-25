/**
 * Idempotent native device calendar sync for doctor appointments.
 * Creates a dedicated "Nneka Appointments" calendar on iOS/Android and keeps
 * Pending (requested) and Confirmed (awaiting_payment / scheduled) bookings in sync.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';

import { brand } from '@/constants/theme';
import { VISIT_MODE_LABELS } from '@/features/doctors/api';
import type { ProviderBookingRow } from '@/types/database';

const SYNC_ENABLED_KEY = 'nneka.doctor.calendarSyncEnabled';
const CALENDAR_ID_KEY = 'nneka.doctor.calendarId';
const EVENT_MAP_KEY = 'nneka.doctor.calendarEvents';
const CALENDAR_TITLE = 'Nneka Appointments';

const ACTIVE_STATUSES = new Set(['requested', 'awaiting_payment', 'scheduled']);
const REMOVED_STATUSES = new Set(['rejected', 'cancelled']);

type EventMap = Record<string, string>;

export async function isDoctorCalendarSyncEnabled(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return (await AsyncStorage.getItem(SYNC_ENABLED_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setDoctorCalendarSyncEnabled(enabled: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (enabled) {
    const perms = await Calendar.requestCalendarPermissionsAsync();
    if (!perms.granted) {
      await AsyncStorage.setItem(SYNC_ENABLED_KEY, '0');
      return false;
    }
  }
  await AsyncStorage.setItem(SYNC_ENABLED_KEY, enabled ? '1' : '0');
  return enabled;
}

async function readEventMap(): Promise<EventMap> {
  try {
    const raw = await AsyncStorage.getItem(EVENT_MAP_KEY);
    return raw ? (JSON.parse(raw) as EventMap) : {};
  } catch {
    return {};
  }
}

async function writeEventMap(map: EventMap): Promise<void> {
  await AsyncStorage.setItem(EVENT_MAP_KEY, JSON.stringify(map));
}

async function getOrCreateNnekaCalendarId(): Promise<string | null> {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const savedId = await AsyncStorage.getItem(CALENDAR_ID_KEY);
  if (savedId && calendars.some((c) => c.id === savedId && c.allowsModifications)) {
    return savedId;
  }

  const existing = calendars.find((c) => c.title === CALENDAR_TITLE && c.allowsModifications);
  if (existing) {
    await AsyncStorage.setItem(CALENDAR_ID_KEY, existing.id);
    return existing.id;
  }

  if (Platform.OS === 'ios') {
    const defaultCal = await Calendar.getDefaultCalendarAsync().catch(() => null);
    const source =
      defaultCal?.source ??
      calendars.find((c) => c.allowsModifications)?.source ??
      null;
    if (!source) return null;
    const id = await Calendar.createCalendarAsync({
      title: CALENDAR_TITLE,
      color: brand.burgundy,
      entityType: Calendar.EntityTypes.EVENT,
      sourceId: source.id,
      source,
      name: CALENDAR_TITLE,
      ownerAccount: 'personal',
      accessLevel: Calendar.CalendarAccessLevel.OWNER,
    });
    await AsyncStorage.setItem(CALENDAR_ID_KEY, id);
    return id;
  }

  const id = await Calendar.createCalendarAsync({
    title: CALENDAR_TITLE,
    color: brand.burgundy,
    entityType: Calendar.EntityTypes.EVENT,
    source: { isLocalAccount: true, name: 'Nneka', type: Calendar.SourceType.LOCAL },
    name: CALENDAR_TITLE,
    ownerAccount: 'personal',
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
  });
  await AsyncStorage.setItem(CALENDAR_ID_KEY, id);
  return id;
}

function buildEventDetails(b: ProviderBookingRow) {
  const patient = b.patient_name?.trim() || 'Patient';
  const mode = b.visit_mode ? VISIT_MODE_LABELS[b.visit_mode] : null;
  const title =
    b.status === 'requested'
      ? `[Pending] ${patient} — Nneka`
      : mode
        ? `${patient} — Nneka (${mode})`
        : `${patient} — Nneka`;

  const startDate = new Date(b.scheduled_at);
  const durationMs = (b.duration_minutes ?? 30) * 60 * 1000;
  const endDate = new Date(startDate.getTime() + durationMs);

  return {
    title,
    startDate,
    endDate,
    notes: b.notes ?? undefined,
  };
}

/** Syncs the doctor's bookings to the native device calendar when sync is enabled and permitted. */
export async function syncDoctorBookingsToDeviceCalendar(
  bookings: ProviderBookingRow[]
): Promise<{ synced: number; removed: number }> {
  if (Platform.OS === 'web') return { synced: 0, removed: 0 };
  const enabled = await isDoctorCalendarSyncEnabled();
  if (!enabled) return { synced: 0, removed: 0 };

  const perms = await Calendar.getCalendarPermissionsAsync();
  if (!perms.granted) return { synced: 0, removed: 0 };

  const calendarId = await getOrCreateNnekaCalendarId();
  if (!calendarId) return { synced: 0, removed: 0 };

  const eventMap = await readEventMap();
  let synced = 0;
  let removed = 0;

  for (const b of bookings) {
    const existingEventId = eventMap[b.id];

    if (REMOVED_STATUSES.has(b.status)) {
      if (existingEventId) {
        await Calendar.deleteEventAsync(existingEventId).catch(() => undefined);
        delete eventMap[b.id];
        removed += 1;
      }
      continue;
    }

    if (!ACTIVE_STATUSES.has(b.status)) continue;

    const details = buildEventDetails(b);
    if (existingEventId) {
      try {
        await Calendar.updateEventAsync(existingEventId, details);
        synced += 1;
        continue;
      } catch {
        // Event may have been deleted manually by the user; recreate it below.
      }
    }

    try {
      const createdId = await Calendar.createEventAsync(calendarId, details);
      eventMap[b.id] = createdId;
      synced += 1;
    } catch {
      // Ignore individual event failures so remaining bookings still sync.
    }
  }

  await writeEventMap(eventMap);
  return { synced, removed };
}
