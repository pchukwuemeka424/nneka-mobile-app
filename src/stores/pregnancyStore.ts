import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import {
  computePregnancySnapshot,
  type PregnancySnapshot,
} from '@/lib/pregnancy/calculations';
import type { Pregnancy } from '@/types/database';

const CACHE_KEY = 'nneka.active_pregnancy.v2';

type PregnancyState = {
  pregnancy: Pregnancy | null;
  snapshot: PregnancySnapshot | null;
  setPregnancy: (pregnancy: Pregnancy | null) => Promise<void>;
  refreshSnapshot: () => void;
  hydrateFromCache: () => Promise<void>;
};

export const usePregnancyStore = create<PregnancyState>((set, get) => ({
  pregnancy: null,
  snapshot: null,

  setPregnancy: async (pregnancy) => {
    const snapshot = pregnancy
      ? computePregnancySnapshot(pregnancy.estimated_due_date)
      : null;
    set({ pregnancy, snapshot });
    if (pregnancy) {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(pregnancy));
    } else {
      await AsyncStorage.removeItem(CACHE_KEY);
    }
  },

  refreshSnapshot: () => {
    const pregnancy = get().pregnancy;
    if (!pregnancy) {
      set({ snapshot: null });
      return;
    }
    set({ snapshot: computePregnancySnapshot(pregnancy.estimated_due_date) });
  },

  hydrateFromCache: async () => {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    try {
      const pregnancy = JSON.parse(raw) as Pregnancy;
      await get().setPregnancy(pregnancy);
    } catch {
      await AsyncStorage.removeItem(CACHE_KEY);
    }
  },
}));
