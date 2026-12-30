import { create } from 'zustand';

import { secureStorage } from '@/lib/storage';

import type { GuestContact } from '../kit/guest';

/** The buyer site remembers a guest's name + phone for the next inquiry (`sm-guest`); the app keeps them in the encrypted store. */
const KEY = 'sm.guest';

interface GuestMemoryState {
  guest: GuestContact;
  loaded: boolean;
  /** Reads the stored details once (the inquiry sheet calls it when it opens). */
  load: () => void;
  remember: (guest: GuestContact) => void;
  forget: () => void;
}

const EMPTY: GuestContact = { name: '', phone: '' };

export const useGuestMemory = create<GuestMemoryState>((set, get) => ({
  guest: EMPTY,
  loaded: false,
  load: () => {
    if (get().loaded) return;
    set({ loaded: true });
    void secureStorage.get(KEY).then((raw) => {
      if (!raw) return;
      try {
        const stored = JSON.parse(raw) as Partial<GuestContact>;
        set({ guest: { name: String(stored.name ?? '').slice(0, 80), phone: String(stored.phone ?? '').slice(0, 20) } });
      } catch {
        // unreadable → start empty
      }
    });
  },
  remember: (guest) => {
    const next = { name: guest.name.trim().slice(0, 80), phone: guest.phone.trim().slice(0, 20) };
    set({ guest: next, loaded: true });
    void secureStorage.set(KEY, JSON.stringify(next));
  },
  forget: () => {
    set({ guest: EMPTY });
    void secureStorage.remove(KEY);
  },
}));
