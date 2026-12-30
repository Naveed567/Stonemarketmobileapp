/**
 * The notification stream as a pure state machine: session / app-state /
 * stream events in → next state + the side effects to run. The runtime
 * (`runtime.ts`) only executes the actions; every decision is here (tested).
 *
 * Rules (web repo `docs/mobile/API.md` §4):
 *  - one stream, for the ACTIVE mode's role, only while the app is in the foreground;
 *  - while the stream is not open, `unread-count` is polled every 60 s;
 *  - a dropped stream reconnects with exponential backoff + jitter;
 *  - `revoke` (or a 401 on connect) → probe `unread-count`: 401 = the API client signs the role out,
 *    200 = reconnect with the current token;
 *  - a new token for the role (sign-in, password / phone / email change) → reconnect and register push again.
 */
import { backoffDelay } from './backoff';

export type StreamRole = 'buyer' | 'seller';

/** idle = nothing running · connecting = request sent · open = `ready` seen · waiting = backoff timer · probing = checking the session. */
export type StreamPhase = 'idle' | 'connecting' | 'open' | 'waiting' | 'probing';

export interface StreamState {
  phase: StreamPhase;
  role: StreamRole | null;
  /** Token of the active role's session; null when signed out. */
  token: string | null;
  foreground: boolean;
  /** Failures since the stream last stayed open — drives the backoff. */
  attempt: number;
}

export const initialStreamState = (foreground = true): StreamState => ({ phase: 'idle', role: null, token: null, foreground, attempt: 0 });

export type StreamEvent =
  /** The active mode's role and its token (sent on start and whenever either changes). */
  | { type: 'session'; role: StreamRole; token: string | null }
  | { type: 'foreground' }
  | { type: 'background' }
  /** The server said `ready`. */
  | { type: 'opened' }
  /** The stream has stayed open long enough to forget earlier failures. */
  | { type: 'settled' }
  /** The connection failed or ended (`status` = HTTP status when the server answered). */
  | { type: 'failed'; status?: number }
  /** The server sent `revoke` (the session ended somewhere). */
  | { type: 'revoked' }
  | { type: 'probe-ok' }
  | { type: 'probe-unauthorized' }
  | { type: 'probe-failed' }
  | { type: 'retry-due' };

export type StreamAction =
  | { type: 'connect'; role: StreamRole; token: string }
  | { type: 'disconnect' }
  | { type: 'schedule-retry'; delayMs: number }
  | { type: 'cancel-retry' }
  | { type: 'probe'; role: StreamRole }
  | { type: 'start-polling'; role: StreamRole }
  | { type: 'stop-polling' }
  /** M4: (re-)register this phone for push — after sign-in, a new token, app start. */
  | { type: 'register-push'; role: StreamRole };

export interface StreamStep {
  state: StreamState;
  actions: StreamAction[];
}

const TEARDOWN: StreamAction[] = [{ type: 'disconnect' }, { type: 'cancel-retry' }, { type: 'stop-polling' }];
const stay = (state: StreamState): StreamStep => ({ state, actions: [] });

const retryLater = (state: StreamState, role: StreamRole, random: () => number, before: StreamAction[]): StreamStep => ({
  state: { ...state, phase: 'waiting', attempt: state.attempt + 1 },
  actions: [...before, { type: 'schedule-retry', delayMs: backoffDelay(state.attempt, random) }, { type: 'start-polling', role }],
});

export const streamReducer = (state: StreamState, event: StreamEvent, random: () => number = Math.random): StreamStep => {
  const { role, token } = state;
  const live = !!role && !!token;

  switch (event.type) {
    case 'session': {
      if (event.role === role && event.token === token) return stay(state);
      const teardown = state.phase === 'idle' ? [] : TEARDOWN;
      const next: StreamState = { ...state, role: event.role, token: event.token, attempt: 0, phase: 'idle' };
      if (!event.token) return { state: next, actions: teardown };
      const push: StreamAction = { type: 'register-push', role: event.role };
      if (!state.foreground) return { state: next, actions: [...teardown, push] };
      return {
        state: { ...next, phase: 'connecting' },
        actions: [...teardown, push, { type: 'connect', role: event.role, token: event.token }, { type: 'start-polling', role: event.role }],
      };
    }

    case 'background':
      if (!state.foreground && state.phase === 'idle') return stay(state);
      return { state: { ...state, foreground: false, phase: 'idle' }, actions: state.phase === 'idle' ? [] : TEARDOWN };

    case 'foreground': {
      if (state.foreground && state.phase !== 'idle') return stay(state);
      const next = { ...state, foreground: true };
      if (!live || state.phase !== 'idle') return stay(next);
      return { state: { ...next, phase: 'connecting' }, actions: [{ type: 'connect', role: role!, token: token! }, { type: 'start-polling', role: role! }] };
    }

    case 'opened':
      if (state.phase !== 'connecting') return stay(state);
      return { state: { ...state, phase: 'open' }, actions: [{ type: 'stop-polling' }] };

    case 'settled':
      return state.phase === 'open' && state.attempt !== 0 ? stay({ ...state, attempt: 0 }) : stay(state);

    case 'failed':
      if (!live || (state.phase !== 'connecting' && state.phase !== 'open')) return stay(state);
      // 401 before the stream opened = the token was refused: let the probe decide (it signs the role out on 401).
      if (event.status === 401) return { state: { ...state, phase: 'probing' }, actions: [{ type: 'disconnect' }, { type: 'probe', role: role! }, { type: 'start-polling', role: role! }] };
      return retryLater(state, role!, random, [{ type: 'disconnect' }]);

    case 'revoked':
      if (!live || (state.phase !== 'connecting' && state.phase !== 'open')) return stay(state);
      return { state: { ...state, phase: 'probing' }, actions: [{ type: 'disconnect' }, { type: 'probe', role: role! }, { type: 'start-polling', role: role! }] };

    case 'probe-ok':
      // The session is fine: come back after a short backoff (never a tight loop when the stream keeps refusing).
      if (!live || state.phase !== 'probing') return stay(state);
      return retryLater(state, role!, random, []);

    case 'probe-failed':
      if (!live || state.phase !== 'probing') return stay(state);
      return retryLater(state, role!, random, []);

    case 'probe-unauthorized':
      // The API client has already signed the role out; the `session` event that follows is then a no-op.
      if (state.phase !== 'probing') return stay(state);
      return { state: { ...state, phase: 'idle', token: null, attempt: 0 }, actions: [{ type: 'cancel-retry' }, { type: 'stop-polling' }] };

    case 'retry-due':
      if (!live || state.phase !== 'waiting' || !state.foreground) return stay(state);
      return { state: { ...state, phase: 'connecting' }, actions: [{ type: 'connect', role: role!, token: token! }] };

    default:
      return stay(state);
  }
};

/** Runs a list of events through the reducer (tests, and the runtime's replay on start). */
export const runStream = (state: StreamState, events: readonly StreamEvent[], random: () => number = Math.random): StreamStep =>
  events.reduce<StreamStep>((step, event) => {
    const next = streamReducer(step.state, event, random);
    return { state: next.state, actions: [...step.actions, ...next.actions] };
  }, { state, actions: [] });
