import { create } from 'zustand';

import { STORAGE_KEYS, secureStorage } from '@/lib/storage';

import {
  NO_SESSIONS,
  ROLES,
  parseSession,
  serializeSession,
  startMode,
  type Role,
  type Session,
  type SessionUser,
  type Sessions,
} from './session.logic';

interface SessionState {
  /** False until SecureStore has been read (the splash screen stays up meanwhile). */
  hydrated: boolean;
  sessions: Sessions;
  /** Which side of the app is in front. */
  mode: Role;
  /** The welcome screen has been answered once (Buyer / Seller / guest). */
  welcomed: boolean;

  hydrate: () => Promise<void>;
  setSession: (role: Role, token: string, user: SessionUser) => void;
  setToken: (role: Role, token: string) => void;
  setUser: (role: Role, user: SessionUser) => void;
  clearSession: (role: Role) => void;
  setMode: (mode: Role) => void;
  setWelcomed: (welcomed: boolean) => void;
}

const persistSession = (role: Role, session: Session | null): void => {
  if (session) void secureStorage.set(STORAGE_KEYS.session(role), serializeSession(session));
  else void secureStorage.remove(STORAGE_KEYS.session(role));
};

const persistMode = (mode: Role, welcomed: boolean): void => {
  void secureStorage.set(STORAGE_KEYS.mode, JSON.stringify({ mode, welcomed }));
};

/**
 * Sessions (one per role) + the active mode. Tokens live in SecureStore only;
 * this store is the in-memory mirror the UI and the API client read.
 */
export const useSessionStore = create<SessionState>((set, get) => ({
  hydrated: false,
  sessions: NO_SESSIONS,
  mode: 'buyer',
  welcomed: false,

  hydrate: async () => {
    if (get().hydrated) return;
    const now = Date.now();
    const [buyerRaw, sellerRaw, modeRaw] = await Promise.all([
      secureStorage.get(STORAGE_KEYS.session('buyer')),
      secureStorage.get(STORAGE_KEYS.session('seller')),
      secureStorage.get(STORAGE_KEYS.mode),
    ]);
    const sessions: Sessions = { buyer: parseSession(buyerRaw, 'buyer', now), seller: parseSession(sellerRaw, 'seller', now) };
    // A stored value that no longer parses (expired, corrupted) is removed.
    for (const role of ROLES) if (!sessions[role] && (role === 'buyer' ? buyerRaw : sellerRaw)) void secureStorage.remove(STORAGE_KEYS.session(role));
    let stored: { mode?: Role; welcomed?: boolean } = {};
    try {
      stored = modeRaw ? (JSON.parse(modeRaw) as typeof stored) : {};
    } catch {
      stored = {};
    }
    set({
      hydrated: true,
      sessions,
      mode: startMode(stored.mode, sessions),
      welcomed: stored.welcomed === true || !!sessions.buyer || !!sessions.seller,
    });
  },

  setSession: (role, token, user) => {
    const session: Session = { token, issuedAt: Date.now(), user };
    persistSession(role, session);
    set((s) => ({ sessions: { ...s.sessions, [role]: session } }));
  },

  setToken: (role, token) => {
    const current = get().sessions[role];
    if (!current) return;
    const session: Session = { ...current, token, issuedAt: Date.now() };
    persistSession(role, session);
    set((s) => ({ sessions: { ...s.sessions, [role]: session } }));
  },

  setUser: (role, user) => {
    const current = get().sessions[role];
    if (!current || user.role !== role) return;
    const session: Session = { ...current, user };
    persistSession(role, session);
    set((s) => ({ sessions: { ...s.sessions, [role]: session } }));
  },

  clearSession: (role) => {
    persistSession(role, null);
    set((s) => {
      const sessions = { ...s.sessions, [role]: null };
      const mode = startMode(s.mode, sessions);
      if (mode !== s.mode) persistMode(mode, s.welcomed);
      return { sessions, mode };
    });
  },

  setMode: (mode) => {
    persistMode(mode, get().welcomed);
    set({ mode });
  },

  setWelcomed: (welcomed) => {
    persistMode(get().mode, welcomed);
    set({ welcomed });
  },
}));

/** Non-hook access for the API client and other plain modules. */
export const sessionState = () => useSessionStore.getState();
