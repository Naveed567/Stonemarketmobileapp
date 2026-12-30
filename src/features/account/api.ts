/**
 * Account self-service — `/api/account/*` and the caller's notification
 * preferences. Role-agnostic: every call takes the role whose session it acts
 * on; nothing here branches on buyer / seller.
 */
import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { queryClient } from '@/api/query-client';
import { privateKey, sessionState, type Role, type SessionUser } from '@/session';

import type {
  Account,
  AccountResponse,
  ContactConfirmResponse,
  DeletionCreated,
  DeletionState,
  OtpSent,
  Preferences,
  PreferencesPatch,
  ProfileSaveResponse,
  SessionReissue,
} from './types';

export const accountKeys = {
  account: (role: Role) => privateKey(role, 'account', 'detail'),
  deletion: (role: Role) => privateKey(role, 'account', 'delete-request'),
  preferences: (role: Role) => privateKey(role, 'account', 'notification-preferences'),
};

/** Keeps the session snapshot and the `useMe` cache in step with what an account route returned. */
const adoptUser = (role: Role, user: SessionUser | undefined): void => {
  if (!user) return;
  sessionState().setUser(role, user);
  queryClient.setQueryData(privateKey(role, 'me'), user);
};

/**
 * A security change bumped the session version: the old token is dead, the
 * response carries the new one. Store it BEFORE anything else runs a request.
 */
const adoptToken = (role: Role, res: SessionReissue): void => {
  if (res.token) sessionState().setToken(role, res.token);
};

const adoptAccount = (role: Role, account: Account | undefined): void => {
  if (account) queryClient.setQueryData(accountKeys.account(role), account);
};

export const useAccount = (role: Role, enabled = true) =>
  useQuery({
    queryKey: accountKeys.account(role),
    enabled,
    queryFn: async ({ signal }) => (await api.get<AccountResponse>('/api/account', { auth: role, signal })).account,
  });

/** `PUT /api/account/profile` — send only the fields that changed. */
export const saveProfile = async (role: Role, patch: Record<string, string | null>): Promise<ProfileSaveResponse> => {
  const res = await api.put<ProfileSaveResponse>('/api/account/profile', { auth: role, body: patch });
  adoptAccount(role, res.account);
  adoptUser(role, res.user);
  void queryClient.invalidateQueries({ queryKey: privateKey(role, 'me') });
  return res;
};

/** Accounts without a password: a code to the account phone stands in for the current password. */
export const requestPasswordCode = (role: Role): Promise<OtpSent> => api.post<OtpSent>('/api/account/password/otp', { auth: role });

export const changePassword = async (role: Role, body: { currentPassword: string; newPassword: string } | { code: string; newPassword: string }): Promise<void> => {
  adoptToken(role, await api.post<SessionReissue>('/api/account/password', { auth: role, body }));
  void queryClient.invalidateQueries({ queryKey: accountKeys.account(role) });
};

export type ContactKind = 'phone' | 'email';

export const startContactChange = (role: Role, kind: ContactKind, value: string, currentPassword: string): Promise<OtpSent> =>
  api.post<OtpSent>(`/api/account/${kind}/start`, { auth: role, body: { [kind]: value, currentPassword } });

export const confirmContactChange = async (role: Role, kind: ContactKind, value: string, code: string): Promise<ContactConfirmResponse> => {
  const res = await api.post<ContactConfirmResponse>(`/api/account/${kind}/confirm`, { auth: role, body: { [kind]: value, code } });
  adoptToken(role, res);
  adoptUser(role, res.user);
  adoptAccount(role, res.account);
  return res;
};

export const useDeletionRequest = (role: Role, enabled = true) =>
  useQuery({
    queryKey: accountKeys.deletion(role),
    enabled,
    queryFn: ({ signal }) => api.get<DeletionState>('/api/account/delete-request', { auth: role, signal }),
  });

export const requestDeletion = async (role: Role, body: { reason?: string; currentPassword?: string }): Promise<DeletionCreated> => {
  const res = await api.post<DeletionCreated>('/api/account/delete-request', { auth: role, body });
  queryClient.setQueryData<DeletionState>(accountKeys.deletion(role), { request: res.request, days: res.days });
  return res;
};

export const cancelDeletion = async (role: Role): Promise<void> => {
  await api.delete('/api/account/delete-request', { auth: role });
  queryClient.setQueryData<DeletionState>(accountKeys.deletion(role), (old) => ({ request: null, days: old?.days ?? 30 }));
};

export const usePreferences = (role: Role, enabled = true) =>
  useQuery({
    queryKey: accountKeys.preferences(role),
    enabled,
    queryFn: ({ signal }) => api.get<Preferences>('/api/notifications/preferences', { auth: role, signal }),
  });

export const savePreferences = (role: Role, patch: PreferencesPatch): Promise<Preferences> =>
  api.put<Preferences>('/api/notifications/preferences', { auth: role, body: patch });
