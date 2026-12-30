/**
 * `/api/onboarding/*` — the wizard's reads and writes. Every write answers
 * with the new derived state, which is merged into the cached wizard data (no
 * refetch, no flash). Documents are private: bytes come through the API with
 * the bearer header into a temporary file — never a public URL.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';

import { ApiError, api, apiBaseUrl, joinUrl } from '@/api';
import { buildHeaders } from '@/api/client';
import { uploadImageFile, type LocalFile, type UploadProgressHandler } from '@/features/media/image-upload';
import { privateKey, sessionState, useIsSignedIn } from '@/session';
import type { DocumentKind } from '@shared/seller-schema/onboarding';

import { sellerKeys } from '../api';
import { isWaiting, tempFileName } from './model';
import type { BusinessPayload, LinesPayload, OnboardingData, OnboardingDoc, OnboardingPatch } from './types';

/** Under `sellerKeys.onboarding`, so invalidating the dashboard's onboarding state refreshes the wizard too. */
export const onboardingKeys = {
  wizard: [...sellerKeys.onboarding, 'wizard'] as const,
  file: (id: string) => [...sellerKeys.onboarding, 'file', id] as const,
};

const WAITING_POLL_MS = 60_000;

/** `GET /api/onboarding` — the wizard's single source. Re-checks every minute while the team is reviewing. */
export const useOnboarding = () => {
  const signedIn = useIsSignedIn('seller');
  return useQuery({
    queryKey: onboardingKeys.wizard,
    enabled: signedIn,
    staleTime: 30_000,
    queryFn: ({ signal }) => api.get<OnboardingData>('/api/onboarding', { auth: 'seller', signal }),
    refetchInterval: (query) => (isWaiting(query.state.data) ? WAITING_POLL_MS : false),
  });
};

/** Merges a write's answer into the cache and keeps the dashboard's state and `/api/auth/me` in step. */
export const applyOnboarding = (client: QueryClient, patch: OnboardingPatch): void => {
  client.setQueryData<OnboardingData>(onboardingKeys.wizard, (current) => (current ? { ...current, ...patch } : current));
  if (patch.state) client.setQueryData(sellerKeys.onboarding, patch.state);
  // The dashboard guard and the line gates read the profile from `me`.
  if (patch.profile) void client.invalidateQueries({ queryKey: privateKey('seller', 'me') });
};

export const useApplyOnboarding = (): ((patch: OnboardingPatch) => void) => {
  const client = useQueryClient();
  return (patch) => applyOnboarding(client, patch);
};

const pick = (r: OnboardingPatch): OnboardingPatch => {
  const out: OnboardingPatch = {};
  if (r.state) out.state = r.state;
  if (r.profile !== undefined) out.profile = r.profile;
  if (r.answers) out.answers = r.answers;
  if (r.documents) out.documents = r.documents;
  return out;
};

const useWrite = <V>(send: (vars: V) => Promise<OnboardingPatch>) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (vars: V) => pick(await send(vars)),
    onSuccess: (patch) => applyOnboarding(client, patch),
  });
};

/** `PUT /api/onboarding/business` — the first save creates the seller profile. */
export const useSaveBusiness = () => useWrite((body: BusinessPayload) => api.put<OnboardingPatch>('/api/onboarding/business', { body, auth: 'seller' }));

/** `PUT /api/onboarding/lines` — replaces the declaration and its answers. */
export const useSaveLines = () => useWrite((body: LinesPayload) => api.put<OnboardingPatch>('/api/onboarding/lines', { body, auth: 'seller' }));

/** `POST /api/onboarding/terms` — the Seller Terms and the terms of every declared line, in one call. */
export const useAcceptTerms = () => useWrite((_: void) => api.post<OnboardingPatch>('/api/onboarding/terms', { body: { accept: true }, auth: 'seller' }));

/** `POST /api/onboarding/submit`. */
export const useSubmitOnboarding = () => useWrite((_: void) => api.post<OnboardingPatch>('/api/onboarding/submit', { auth: 'seller' }));

/** `DELETE /api/onboarding/documents/:id` — only a file that is still waiting, before the application is sent. */
export const useRemoveDocument = () => useWrite((id: string) => api.delete<OnboardingPatch>(`/api/onboarding/documents/${encodeURIComponent(id)}`, { auth: 'seller' }));

/** `POST /api/onboarding/documents` (multipart `file` + `kind`) with upload progress. Answers 201 `{ document, state, documents }`. */
export const uploadDocument = async (kind: DocumentKind, file: LocalFile, onProgress?: UploadProgressHandler, signal?: AbortSignal): Promise<OnboardingPatch> =>
  pick(await uploadImageFile<OnboardingPatch>('/api/onboarding/documents', file, { fields: { kind }, onProgress, signal }));

/* ───────────────────────── private files ───────────────────────── */

const downloaded = new Set<string>();

/**
 * `GET /api/onboarding/documents/:id/file` → a temporary file in the app cache
 * (the API sends raw bytes and needs the bearer header). Returns its `file://` URI.
 */
export const downloadDocument = async (doc: Pick<OnboardingDoc, 'id' | 'mime'>): Promise<string> => {
  const token = sessionState().sessions.seller?.token ?? null;
  const target = new File(Paths.cache, tempFileName(doc));
  try {
    const file = await File.downloadFileAsync(joinUrl(apiBaseUrl(), `/api/onboarding/documents/${encodeURIComponent(doc.id)}/file`), target, {
      headers: buildHeaders({ token, json: false, extra: { Accept: '*/*' } }),
      idempotent: true,
    });
    downloaded.add(file.uri);
    return file.uri;
  } catch {
    throw new ApiError({ kind: 'network', message: 'Could not load this file. Check your connection and try again.' });
  }
};

/** Deletes the temporary copies (the API marks these files `no-store`). Called when the wizard closes. */
export const forgetDownloadedDocuments = (): void => {
  for (const uri of downloaded) {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // already gone
    }
  }
  downloaded.clear();
};

/** The temporary local copy of one private document (thumbnail / preview). Not kept once nothing shows it. */
export const useDocumentFile = (doc: Pick<OnboardingDoc, 'id' | 'mime'>, enabled = true) =>
  useQuery({
    queryKey: onboardingKeys.file(doc.id),
    enabled,
    staleTime: Infinity,
    gcTime: 0,
    retry: 1,
    queryFn: () => downloadDocument(doc),
  });

/** Opens a downloaded file with the system viewer (Quick Look on iOS, a PDF app on Android). False when nothing can show it. */
export const previewFile = async (uri: string, mimeType: string, title: string): Promise<boolean> => {
  try {
    const file = new File(uri);
    if (!(await file.canPreview({ mimeType }))) return false;
    await file.preview({ mimeType, title });
    return true;
  } catch {
    return false;
  }
};
