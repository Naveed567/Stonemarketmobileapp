import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  /** Optional action ("Undo", "Retry"). */
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
}

interface ToastState {
  toast: ToastItem | null;
  show: (toast: Omit<ToastItem, 'id' | 'durationMs'> & { durationMs?: number }) => void;
  hide: (id?: number) => void;
}

let nextId = 1;

/** One toast at a time — a new one replaces the current one. Rendered by <ToastHost /> in the root layout. */
export const useToastStore = create<ToastState>((set, get) => ({
  toast: null,
  show: (toast) => set({ toast: { ...toast, id: nextId++, durationMs: toast.durationMs ?? (toast.kind === 'error' ? 5000 : 3500) } }),
  hide: (id) => {
    if (id === undefined || get().toast?.id === id) set({ toast: null });
  },
}));

/** Show a toast from anywhere (screens, mutations, plain modules). */
export const showToast = (toast: { kind?: ToastKind; message: string; actionLabel?: string; onAction?: () => void; durationMs?: number }): void =>
  useToastStore.getState().show({ kind: 'info', ...toast });
