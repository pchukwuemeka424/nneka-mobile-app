/**
 * Expo push token registration for server-driven Cycle Intelligence notifications.
 * When a device has an active server push token, on-device cycle reminders are
 * cancelled so users never receive duplicates.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';

import { KIND_CHANNELS } from './reminders/types';
import { NOTIFICATION_SOUND } from './sound';

const TOKEN_KEY = 'nneka.push.token';
const ACTIVE_KEY = 'nneka.push.active';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PushRegistrationResult =
  | { status: 'registered'; token: string }
  | { status: 'permission_denied' }
  | { status: 'missing_project_id' }
  | { status: 'unsupported' }
  | { status: 'error'; message: string };

export function easProjectId(): string | null {
  const id =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId ??
    null;
  return id && UUID.test(id) ? id : null;
}

export async function serverPushActiveForDevice(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ACTIVE_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function registerForServerPush(): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web' || !isSupabaseConfigured) return { status: 'unsupported' };
  const projectId = easProjectId();
  if (!projectId) return { status: 'missing_project_id' };

  const perms = await Notifications.getPermissionsAsync();
  let granted = perms.granted;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return { status: 'permission_denied' };

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('cycle', {
        name: 'Cycle reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: NOTIFICATION_SOUND,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      });
      for (const ch of Object.values(KIND_CHANNELS)) {
        await Notifications.setNotificationChannelAsync(ch.id, {
          name: ch.name,
          importance: Notifications.AndroidImportance.DEFAULT,
          sound: NOTIFICATION_SOUND,
        });
      }
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    // RPC so a device that switches accounts moves to the signed-in user.
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
      p_device_name: Constants.deviceName ?? null,
    });
    if (error) throw error;
    await AsyncStorage.multiSet([
      [TOKEN_KEY, token],
      [ACTIVE_KEY, '1'],
    ]);
    return { status: 'registered', token };
  } catch (e) {
    return { status: 'error', message: e instanceof Error ? e.message : 'Push registration failed' };
  }
}

export async function unregisterServerPush(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (token && isSupabaseConfigured) {
    await supabase.rpc('deactivate_push_token', { p_token: token });
  }
  await AsyncStorage.multiRemove([TOKEN_KEY, ACTIVE_KEY]);
}
