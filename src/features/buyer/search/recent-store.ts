import { create } from 'zustand';

import { secureStorage } from '@/lib/storage';

import { addRecent, parseRecent, serializeRecent } from './recent-searches';

const KEY = 'sm.recent-searches';

interface RecentState {
  terms: string[];
  loaded: boolean;
  /** Reads the stored list once (the search screen calls it when it first opens). */
  load: () => void;
  add: (term: string) => void;
  clear: () => void;
}

/** The buyer's last searches — on this device only, never sent anywhere. */
export const useRecentSearches = create<RecentState>((set, get) => ({
  terms: [],
  loaded: false,
  load: () => {
    if (get().loaded) return;
    set({ loaded: true });
    void secureStorage.get(KEY).then((raw) => {
      const stored = parseRecent(raw);
      // Searches made before the read finished stay on top.
      if (stored.length) set((state) => ({ terms: [...state.terms].reverse().reduce((list, term) => addRecent(list, term), stored) }));
    });
  },
  add: (term) => {
    const next = addRecent(get().terms, term);
    if (next.join('\n') === get().terms.join('\n')) return;
    set({ terms: next });
    void secureStorage.set(KEY, serializeRecent(next));
  },
  clear: () => {
    set({ terms: [] });
    void secureStorage.remove(KEY);
  },
}));
