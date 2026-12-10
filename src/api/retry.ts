import { ApiError } from './errors';

export const MAX_QUERY_RETRIES = 2;

/**
 * Retry rule for queries: retry transport failures and 5xx / 408 / 429 a
 * couple of times; never retry an answer that will not change (4xx).
 * Mutations never retry (see query-client.ts).
 */
export const shouldRetryQuery = (failureCount: number, error: unknown): boolean => {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  if (!(error instanceof ApiError)) return false;
  if (error.kind === 'aborted' || error.kind === 'parse') return false;
  if (error.kind === 'network' || error.kind === 'timeout') return true;
  return error.status >= 500 || error.status === 408 || error.status === 429;
};

/** 1 s, 2 s, 4 s … capped at 8 s. */
export const retryDelay = (attempt: number): number => Math.min(1000 * 2 ** attempt, 8000);
