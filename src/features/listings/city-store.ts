import { create } from 'zustand';

import { secureStorage } from '@/lib/storage';

const KEY = 'sm.feed-city';

interface CityState {
  /** The buyer's city filter; null = everywhere. Shared by Home and Search, like the web's `sm-feed-city`. */
  city: string | null;
  /** True once the stored city was read (a change before that is the start-up read, not the buyer). */
  hydrated: boolean;
  setCity: (city: string | null) => void;
  hydrate: () => Promise<void>;
}

export const useCityStore = create<CityState>((set, get) => ({
  city: null,
  hydrated: false,
  setCity: (value) => {
    const city = value && value.trim() ? value.trim().slice(0, 60) : null;
    set({ city });
    if (city) void secureStorage.set(KEY, city);
    else void secureStorage.remove(KEY);
  },
  hydrate: async () => {
    const stored = await secureStorage.get(KEY);
    // A city picked while the read was running wins over the stored one.
    set({ hydrated: true, city: get().city ?? (stored ? stored.slice(0, 60) : null) });
  },
}));
