import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';

import { resetCycleReminderSignature } from '@/features/cycle/sync';
import { unregisterServerPush } from '@/lib/notifications/push';
import { resetReminderSignatures } from '@/lib/notifications/reminders/sync';
import { cancelAllNnekaReminders, cancelCycleReminders } from '@/lib/notifications/scheduler';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';

type AuthState = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  initializing: boolean;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  bootstrap: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  profile: null,
  initializing: true,

  setSession: (session) => {
    set({ session, user: session?.user ?? null });
  },

  setProfile: (profile) => set({ profile }),

  refreshProfile: async () => {
    const userId = get().user?.id;
    if (!userId || !isSupabaseConfigured) {
      set({ profile: null });
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    set({ profile: data });
  },

  signOut: async () => {
    // Stop this device receiving any of the signed-out user's notifications.
    await Promise.allSettled([
      unregisterServerPush(),
      cancelCycleReminders(),
      cancelAllNnekaReminders(),
    ]);
    resetReminderSignatures();
    resetCycleReminderSignature();
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    set({ session: null, user: null, profile: null });
  },

  bootstrap: async () => {
    try {
      if (!isSupabaseConfigured) {
        set({ initializing: false, session: null, user: null, profile: null });
        return;
      }
      const { data } = await supabase.auth.getSession();
      set({
        session: data.session,
        user: data.session?.user ?? null,
      });
      if (data.session?.user) {
        await get().refreshProfile();
      }
    } finally {
      set({ initializing: false });
    }
  },
}));
