import { api, configureApi, formDataOf, request, type AuthToken } from './client';
import { ApiError, errorMessage, parseApiError } from './errors';
import { buildQuery, joinUrl } from './query-string';
import { retryDelay, shouldRetryQuery } from './retry';

type FetchCall = { url: string; init: RequestInit };

const fakeFetch = (respond: (call: FetchCall) => Response | Promise<Response>) => {
  const calls: FetchCall[] = [];
  const impl = (async (url: unknown, init?: RequestInit) => {
    const call = { url: String(url), init: init ?? {} };
    calls.push(call);
    return respond(call);
  }) as typeof fetch;
  return { impl, calls };
};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const headersOf = (call: FetchCall) => call.init.headers as Record<string, string>;

const setup = (respond: (call: FetchCall) => Response | Promise<Response>, tokens: Partial<Record<'buyer' | 'seller', string>> = {}, mode: 'buyer' | 'seller' = 'buyer') => {
  const { impl, calls } = fakeFetch(respond);
  const unauthorized: AuthToken[] = [];
  configureApi({
    baseUrl: 'https://api.example.test/',
    appVersion: '1.2.3',
    platform: 'android',
    fetchImpl: impl,
    defaultTimeoutMs: 1000,
    getToken: (auth) => {
      const role = auth === 'active' ? mode : auth;
      const token = tokens[role];
      return token ? { token, role } : null;
    },
    onUnauthorized: (auth) => unauthorized.push(auth),
  });
  return { calls, unauthorized };
};

describe('buildQuery', () => {
  it('returns an empty string for nothing', () => {
    expect(buildQuery()).toBe('');
    expect(buildQuery({})).toBe('');
    expect(buildQuery({ a: undefined, b: null, c: '' })).toBe('');
  });
  it('encodes values and keeps key order', () => {
    expect(buildQuery({ q: 'black galaxy & co', city: 'Lahore', page: 2 })).toBe('?q=black%20galaxy%20%26%20co&city=Lahore&page=2');
  });
  it('repeats the key for arrays and skips empty items', () => {
    expect(buildQuery({ vertical: ['stone', 'machinery'], status: [], city: ['Lahore', null, ''] })).toBe('?vertical=stone&vertical=machinery&city=Lahore');
  });
  it('writes booleans and zero, drops NaN', () => {
    expect(buildQuery({ strict: true, off: false, n: 0, bad: Number.NaN })).toBe('?strict=true&off=false&n=0');
  });
});

describe('joinUrl', () => {
  it('joins without doubling or dropping slashes', () => {
    expect(joinUrl('https://a.test/', '/api/x')).toBe('https://a.test/api/x');
    expect(joinUrl('https://a.test', 'api/x')).toBe('https://a.test/api/x');
  });
  it('leaves absolute URLs alone', () => {
    expect(joinUrl('https://a.test', 'https://b.test/y')).toBe('https://b.test/y');
  });
});

describe('parseApiError', () => {
  it('reads message, reason and details from the API shape', () => {
    const e = parseApiError(400, { status: 'error', message: 'That code is not right', details: { reason: 'wrong', attemptsLeft: 3, retryAfterSec: 42 } });
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(400);
    expect(e.message).toBe('That code is not right');
    expect(e.reason).toBe('wrong');
    expect(e.attemptsLeft).toBe(3);
    expect(e.retryAfterSec).toBe(42);
    expect(e.kind).toBe('http');
  });
  it('falls back to a friendly message for an HTML or empty body', () => {
    expect(parseApiError(404, null).message).toBe('We could not find that.');
    expect(parseApiError(429, '<html>').message).toMatch(/Too many attempts/);
    expect(parseApiError(502, undefined).message).toMatch(/server had a problem/);
    expect(parseApiError(418, {}).message).toBe('Something went wrong. Please try again.');
  });
  it('ignores malformed details', () => {
    const e = parseApiError(400, { message: 'Bad', details: 'nope' });
    expect(e.reason).toBeNull();
    expect(e.attemptsLeft).toBeNull();
  });
  it('errorMessage never leaks a non-API error', () => {
    expect(errorMessage(new Error('TypeError: x is undefined'))).toBe('Something went wrong. Please try again.');
    expect(errorMessage(parseApiError(401, { message: 'Login required' }))).toBe('Login required');
  });
});

describe('request', () => {
  it('sends the mobile headers and no token for a guest', async () => {
    const { calls } = setup(() => json(200, { success: true }));
    await api.get('/api/listings/search', { query: { city: 'Lahore' } });
    expect(calls[0]!.url).toBe('https://api.example.test/api/listings/search?city=Lahore');
    const h = headersOf(calls[0]!);
    expect(h['x-client']).toBe('mobile');
    expect(h['x-app-version']).toBe('1.2.3');
    expect(h['x-app-platform']).toBe('android');
    expect(h.Accept).toBe('application/json');
    expect(h.Authorization).toBeUndefined();
    expect(h['Content-Type']).toBeUndefined();
    expect(calls[0]!.init.credentials).toBe('omit');
  });

  it("sends the active mode's bearer token, or a named role's", async () => {
    const { calls } = setup(() => json(200, {}), { buyer: 'B', seller: 'S' }, 'seller');
    await api.get('/api/auth/me');
    await api.get('/api/auth/me', { auth: 'buyer' });
    await api.get('/api/catalog', { auth: 'none' });
    expect(headersOf(calls[0]!).Authorization).toBe('Bearer S');
    expect(headersOf(calls[1]!).Authorization).toBe('Bearer B');
    expect(headersOf(calls[2]!).Authorization).toBeUndefined();
  });

  it('serialises a JSON body', async () => {
    const { calls } = setup(() => json(200, { ok: 1 }));
    const res = await api.post<{ ok: number }>('/api/auth/login', { auth: 'none', body: { phone: '03001234567', password: 'x' } });
    expect(res.ok).toBe(1);
    expect(calls[0]!.init.method).toBe('POST');
    expect(headersOf(calls[0]!)['Content-Type']).toBe('application/json');
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ phone: '03001234567', password: 'x' });
  });

  it('turns an API error into ApiError', async () => {
    setup(() => json(400, { status: 'error', message: 'Enter a valid phone number', details: { reason: 'format' } }));
    await expect(api.post('/api/auth/forgot/start', { auth: 'none', body: {} })).rejects.toMatchObject({ name: 'ApiError', status: 400, reason: 'format', message: 'Enter a valid phone number' });
  });

  it('ends the session on a 401 only when a token was sent', async () => {
    // wrong password: 401 without a token → nobody is signed out
    const guest = setup(() => json(401, { message: 'Incorrect phone number or password' }));
    await expect(api.post('/api/auth/login', { auth: 'none', body: {} })).rejects.toMatchObject({ status: 401 });
    expect(guest.unauthorized).toEqual([]);

    const signedIn = setup(() => json(401, { message: 'Session ended — please sign in again' }), { seller: 'S' }, 'seller');
    await expect(api.get('/api/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(signedIn.unauthorized).toEqual([{ token: 'S', role: 'seller' }]);
  });

  it('does not sign out for an explicit token (refresh / logout handle their own 401)', async () => {
    const { unauthorized, calls } = setup(() => json(401, { message: 'no' }), { buyer: 'B' });
    await expect(api.post('/api/auth/refresh', { token: 'OLD' })).rejects.toMatchObject({ status: 401 });
    expect(headersOf(calls[0]!).Authorization).toBe('Bearer OLD');
    expect(unauthorized).toEqual([]);
  });

  it('handles a non-JSON error page (route missing on an older API)', async () => {
    setup(() => new Response('<pre>Cannot GET /api/mobile/config</pre>', { status: 404 }));
    await expect(api.get('/api/mobile/config', { auth: 'none' })).rejects.toMatchObject({ status: 404, isNotFound: true });
  });

  it('reports a 2xx body that is not JSON', async () => {
    setup(() => new Response('<html>captive portal</html>', { status: 200 }));
    await expect(api.get('/api/catalog', { auth: 'none' })).rejects.toMatchObject({ kind: 'parse' });
  });

  it('maps a transport failure to an offline error', async () => {
    setup(() => {
      throw new TypeError('Network request failed');
    });
    await expect(api.get('/api/catalog')).rejects.toMatchObject({ kind: 'network', status: 0, isOffline: true });
  });

  it('times out', async () => {
    setup(
      ({ init }) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await expect(request('/api/slow', { timeoutMs: 20 })).rejects.toMatchObject({ kind: 'timeout', isOffline: true });
  });

  it('reports a caller abort as aborted, not offline', async () => {
    setup(
      ({ init }) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const controller = new AbortController();
    const pending = request('/api/slow', { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ kind: 'aborted' });
  });

  it('uploads multipart without a JSON content type', async () => {
    const { calls } = setup(() => json(200, { success: true }));
    const form = formDataOf({ kind: 'cnic_front', skip: null, n: 2 }, {});
    await api.upload('/api/onboarding/documents', form);
    expect(headersOf(calls[0]!)['Content-Type']).toBeUndefined();
    expect(calls[0]!.init.body).toBe(form);
    expect(form.get('kind')).toBe('cnic_front');
    expect(form.get('n')).toBe('2');
    expect(form.has('skip')).toBe(false);
  });
});

describe('shouldRetryQuery', () => {
  const http = (status: number) => new ApiError({ kind: 'http', status, message: 'x' });
  it('retries transport failures and 5xx / 408 / 429', () => {
    expect(shouldRetryQuery(0, new ApiError({ kind: 'network', message: 'x' }))).toBe(true);
    expect(shouldRetryQuery(1, new ApiError({ kind: 'timeout', message: 'x' }))).toBe(true);
    expect(shouldRetryQuery(0, http(503))).toBe(true);
    expect(shouldRetryQuery(0, http(429))).toBe(true);
    expect(shouldRetryQuery(0, http(408))).toBe(true);
  });
  it('never retries an answer that will not change, or past the limit', () => {
    for (const status of [400, 401, 403, 404, 410]) expect(shouldRetryQuery(0, http(status))).toBe(false);
    expect(shouldRetryQuery(2, http(503))).toBe(false);
    expect(shouldRetryQuery(0, new Error('boom'))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError({ kind: 'aborted', message: 'x' }))).toBe(false);
  });
  it('backs off and caps', () => {
    expect(retryDelay(0)).toBe(1000);
    expect(retryDelay(2)).toBe(4000);
    expect(retryDelay(10)).toBe(8000);
  });
});
