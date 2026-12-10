/**
 * Auth endpoints (web repo: apps/api/src/modules/auth + account). All public —
 * sent without a token. Sign-in routes answer `{ user, token }` for
 * `x-client: mobile`; pass the answer to `completeSignIn` from `@/session`.
 */
import { api } from '@/api';
import type { AuthResponse, Role } from '@/session';

export const login = (body: { phone: string; password: string }) => api.post<AuthResponse>('/api/auth/login', { auth: 'none', body });

/**
 * Creates a buyer or a seller ACCOUNT (the seller's business profile is the
 * onboarding wizard, M3). Registering with the phone of a guest inquiry claims
 * that account (`claimed: true`) — earlier inquiries stay attached.
 */
export const register = (body: { phone: string; name: string; password: string; role: Role; city?: string }) =>
  api.post<AuthResponse>('/api/auth/register', { auth: 'none', body });

export interface ForgotStartResponse {
  success?: boolean;
  message?: string;
  /** Production with SMS off: no code was sent — offer the support path instead. */
  fallback?: boolean;
  /** Masked number the code went to ("+92•••••4567"). */
  sentTo?: string;
  cooldownSec?: number;
  expiresInSec?: number;
  /** Local development only (OTP_DEV_CODES=true on the API). Shown only in __DEV__. */
  devCode?: string;
}

/** Step 1: ask for a reset code by SMS. Always answers the same way whether or not the account exists. */
export const forgotStart = (phone: string) => api.post<ForgotStartResponse>('/api/auth/forgot/start', { auth: 'none', body: { phone } });

/** Step 2: code + new password → signed in. */
export const forgotConfirm = (body: { phone: string; code: string; newPassword: string }) =>
  api.post<AuthResponse>('/api/auth/forgot/confirm', { auth: 'none', body });

/** "Didn't get a code?" — flags a SELLER account for a reset link sent by the StoneMarket team. */
export const requestSupportReset = (phone: string) =>
  api.post<{ success?: boolean; message?: string }>('/api/auth/forgot-password', { auth: 'none', body: { phone } });
