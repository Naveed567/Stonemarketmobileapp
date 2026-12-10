/**
 * The web API's error shape (pakages/error-handler):
 *   { status: "error", message, details?: { reason, attemptsLeft, retryAfterSec, … }, permission? }
 */
export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'aborted' | 'parse';

export interface ApiErrorDetails {
  reason?: string;
  attemptsLeft?: number;
  retryAfterSec?: number;
  [key: string]: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** HTTP status; 0 when the request never got an answer. */
  readonly status: number;
  /** `details.reason` from the API (wrong · locked · expired · cooldown · weak_password …). */
  readonly reason: string | null;
  readonly details: ApiErrorDetails;

  constructor(init: { kind?: ApiErrorKind; status?: number; message: string; reason?: string | null; details?: ApiErrorDetails }) {
    super(init.message);
    this.name = 'ApiError';
    this.kind = init.kind ?? 'http';
    this.status = init.status ?? 0;
    this.details = init.details ?? {};
    this.reason = init.reason ?? (typeof this.details.reason === 'string' ? this.details.reason : null);
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
  get isNotFound(): boolean {
    return this.status === 404;
  }
  /** No answer from the server (offline, DNS, timeout). */
  get isOffline(): boolean {
    return this.kind === 'network' || this.kind === 'timeout';
  }
  get attemptsLeft(): number | null {
    return typeof this.details.attemptsLeft === 'number' ? this.details.attemptsLeft : null;
  }
  get retryAfterSec(): number | null {
    return typeof this.details.retryAfterSec === 'number' ? this.details.retryAfterSec : null;
  }
}

export const GENERIC_ERROR = 'Something went wrong. Please try again.';
export const OFFLINE_ERROR = 'No connection. Check your internet and try again.';
export const TIMEOUT_ERROR = 'This is taking too long. Check your connection and try again.';

const STATUS_FALLBACK: Record<number, string> = {
  401: 'Please sign in to continue.',
  403: 'You do not have access to this.',
  404: 'We could not find that.',
  413: 'That file is too large.',
  429: 'Too many attempts. Please wait a moment and try again.',
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Turns any non-2xx answer (JSON, HTML error page, empty body) into an ApiError. */
export const parseApiError = (status: number, body: unknown): ApiError => {
  const data = isRecord(body) ? body : {};
  const details = isRecord(data.details) ? (data.details as ApiErrorDetails) : {};
  const message =
    typeof data.message === 'string' && data.message.trim()
      ? data.message.trim()
      : STATUS_FALLBACK[status] ?? (status >= 500 ? 'The server had a problem. Please try again in a moment.' : GENERIC_ERROR);
  return new ApiError({ kind: 'http', status, message, details });
};

/** A message that is safe to show, whatever was thrown. */
export const errorMessage = (error: unknown, fallback: string = GENERIC_ERROR): string =>
  error instanceof ApiError ? error.message : fallback;

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;
