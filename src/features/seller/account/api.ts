/**
 * Seller account — product lines. Reading is `GET /api/onboarding` (profile
 * with approved / requested lines, the lines the country may declare);
 * asking for another line is `PUT /api/onboarding/lines`; accepting a line's
 * terms is `POST /api/auth/line-terms`. The business profile itself goes
 * through the role-agnostic account API (`@/features/account/api`).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey } from '@/session';
import type { TermsLine } from '@shared/seller-schema';

import { sellerKeys } from '../api';
import type { LineTermsSaved, LinesRequestBody, LinesSaved, LinesState } from './types';

export const sellerAccountKeys = {
  /** Under the onboarding prefix: anything that invalidates the onboarding state refreshes this too. */
  lines: privateKey('seller', 'onboarding', 'lines'),
};

export const useLinesState = () =>
  useQuery({
    queryKey: sellerAccountKeys.lines,
    queryFn: ({ signal }) => api.get<LinesState>('/api/onboarding', { auth: 'seller', signal }),
  });

/** After a change to the lines: the profile snapshot (`/api/auth/me`) and the onboarding state follow. */
const useAfterLinesChange = () => {
  const client = useQueryClient();
  return async () => {
    await Promise.all([client.invalidateQueries({ queryKey: privateKey('seller', 'me') }), client.invalidateQueries({ queryKey: sellerKeys.onboarding })]);
  };
};

/** Ask for more lines. 400s carry a sentence to show ("Machinery: New or used machines?", "Services are not open yet"). */
export const useRequestLines = () => {
  const client = useQueryClient();
  const after = useAfterLinesChange();
  return useMutation({
    mutationFn: (body: LinesRequestBody) => api.put<LinesSaved>('/api/onboarding/lines', { auth: 'seller', body }),
    onSuccess: async (saved) => {
      client.setQueryData<LinesState>(sellerAccountKeys.lines, (old) => (old ? { ...old, state: saved.state, profile: saved.profile, answers: saved.answers } : old));
      await after();
    },
  });
};

/** Accept the CURRENT version of a line's terms (the server picks the version). Idempotent. */
export const useAcceptLineTerms = () => {
  const after = useAfterLinesChange();
  return useMutation({
    mutationFn: (line: TermsLine) => api.post<LineTermsSaved>('/api/auth/line-terms', { auth: 'seller', body: { line } }),
    onSuccess: after,
  });
};
