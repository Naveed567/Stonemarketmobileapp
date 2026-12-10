/**
 * The ONE way the app talks to the StoneMarket API.
 *
 *   api.get<FeedResponse>('/api/listings/search', { query: { city, page } })
 *   api.post('/api/auth/login', { body: { phone, password }, auth: 'none' })
 *
 * Every request carries `x-client: mobile`, `x-app-version`, `Accept:
 * application/json` and — when a session exists — `Authorization: Bearer`.
 * No cookies. Errors are always `ApiError`. A 401 on a request that carried a
 * token ends that session locally (the navigation guards then show sign-in).
 *
 * This module has no React Native imports so it runs in plain Jest; the app
 * wires the base URL, version and session in `src/session/bootstrap.ts`.
 */
import { ApiError, OFFLINE_ERROR, TIMEOUT_ERROR, parseApiError } from './errors';
import { buildQuery, joinUrl, type QueryParams } from './query-string';

export type SessionRole = 'buyer' | 'seller';
/** Whose token to send: the active mode's (default), a specific role's, or none. */
export type AuthMode = 'active' | SessionRole | 'none';

export interface AuthToken {
  token: string;
  role: SessionRole;
}

export interface ApiRuntime {
  baseUrl: string;
  appVersion: string;
  platform: string;
  /** Token for the request, or null when signed out. */
  getToken: (auth: Exclude<AuthMode, 'none'>) => AuthToken | null;
  /** A request sent with this token was refused with 401. */
  onUnauthorized: (auth: AuthToken) => void;
  fetchImpl: typeof fetch;
  defaultTimeoutMs: number;
}

const runtime: ApiRuntime = {
  baseUrl: '',
  appVersion: '0.0.0',
  platform: 'unknown',
  getToken: () => null,
  onUnauthorized: () => undefined,
  fetchImpl: (...args) => fetch(...args),
  defaultTimeoutMs: 20_000,
};

export const configureApi = (patch: Partial<ApiRuntime>): void => {
  Object.assign(runtime, patch);
};

export const apiBaseUrl = (): string => runtime.baseUrl;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: QueryParams;
  /** JSON body. */
  body?: unknown;
  /** Multipart body (uploads) — see `formDataOf`. Wins over `body`. */
  form?: FormData;
  auth?: AuthMode;
  /** Use this exact token (session refresh / sign-out of a specific session). */
  token?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export const buildHeaders = (opts: { token?: string | null; json: boolean; extra?: Record<string, string> }): Record<string, string> => ({
  Accept: 'application/json',
  'x-client': 'mobile',
  'x-app-version': runtime.appVersion,
  'x-app-platform': runtime.platform,
  ...(opts.json ? { 'Content-Type': 'application/json' } : {}),
  ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
  ...opts.extra,
});

const parseBody = (text: string): unknown => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null; // an HTML error page ("Cannot GET …") or a proxy answer
  }
};

export async function request<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, form, auth = 'active', headers, signal } = options;
  const sent: AuthToken | null = options.token ? null : auth === 'none' ? null : runtime.getToken(auth);
  const token = options.token ?? sent?.token ?? null;
  const url = joinUrl(runtime.baseUrl, path) + buildQuery(query);

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? runtime.defaultTimeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort);
  }

  let response: Response;
  let text: string;
  try {
    response = await runtime.fetchImpl(url, {
      method,
      headers: buildHeaders({ token, json: !form && body !== undefined, extra: headers }),
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: controller.signal,
      credentials: 'omit',
    });
    text = await response.text();
  } catch (cause) {
    if (timedOut) throw new ApiError({ kind: 'timeout', message: TIMEOUT_ERROR });
    if (signal?.aborted) throw new ApiError({ kind: 'aborted', message: 'Cancelled' });
    void cause;
    throw new ApiError({ kind: 'network', message: OFFLINE_ERROR });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  const data = parseBody(text);
  if (!response.ok) {
    const error = parseApiError(response.status, data);
    if (response.status === 401 && sent) runtime.onUnauthorized(sent);
    throw error;
  }
  if (data === null && text) throw new ApiError({ kind: 'parse', status: response.status, message: 'The server sent an answer the app could not read.' });
  return data as T;
}

type BodyOptions = Omit<RequestOptions, 'method'>;

export const api = {
  get: <T = unknown>(path: string, options?: Omit<BodyOptions, 'body' | 'form'>) => request<T>(path, { ...options, method: 'GET' }),
  post: <T = unknown>(path: string, options?: BodyOptions) => request<T>(path, { ...options, method: 'POST' }),
  put: <T = unknown>(path: string, options?: BodyOptions) => request<T>(path, { ...options, method: 'PUT' }),
  patch: <T = unknown>(path: string, options?: BodyOptions) => request<T>(path, { ...options, method: 'PATCH' }),
  delete: <T = unknown>(path: string, options?: BodyOptions) => request<T>(path, { ...options, method: 'DELETE' }),
  /** Multipart upload (photos, documents). Longer timeout; never sets Content-Type so the boundary is added by fetch. */
  upload: <T = unknown>(path: string, form: FormData, options?: Omit<BodyOptions, 'body' | 'form'>) =>
    request<T>(path, { timeoutMs: 120_000, ...options, method: 'POST', form }),
};

/** A file picked on the device (expo-image-picker / expo-document-picker asset). */
export interface UploadFile {
  uri: string;
  name: string;
  type: string;
}

/**
 * Builds multipart form data: plain fields plus files. React Native's
 * FormData takes `{ uri, name, type }` for a file part.
 */
export const formDataOf = (fields: Record<string, string | number | boolean | null | undefined>, files: Record<string, UploadFile | UploadFile[]> = {}): FormData => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    form.append(key, String(value));
  }
  for (const [key, value] of Object.entries(files)) {
    for (const file of Array.isArray(value) ? value : [value]) form.append(key, file as unknown as Blob);
  }
  return form;
};
