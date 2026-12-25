import { useAuthStore } from '@/stores/authStore';

import { syncAllReminders, type SyncOptions } from './sync';

/** Fire-and-forget reminder sync for the signed-in user after data that drives reminders changes. */
export function syncRemindersAfterChange(options: SyncOptions = {}) {
  const userId = useAuthStore.getState().user?.id;
  if (userId) void syncAllReminders(userId, options);
}
