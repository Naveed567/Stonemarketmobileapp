import { create } from 'zustand';

import { secureStorage } from '@/lib/storage';

const KEY = 'sm.feed-city';

interface CityState {
  /** The buyer's city filter; null = everywhere. Shared by Home and Search, like the web's `sm-feed-city`. */
  city: string | null;
  setCity: (city: string | null) => void;
  hydrate: () => Promise<void>;
}

export const useCityStore = create<CityState>((set) => ({
  city: null,
  setCity: (city) => {
    set({ city });
    if (city) void secureStorage.set(KEY, city);
    else void secureStorage.remove(KEY);
  },
  hydrate: async () => {
    const stored = await secureStorage.get(KEY);
    if (stored) set({ city: stored.slice(0, 60) });
  },
}));
