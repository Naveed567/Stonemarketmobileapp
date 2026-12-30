/**
 * The notifications runtime: executes what the pure machine
 * (`stream-machine.ts`) decides. One per app, started by
 * `<NotificationsRuntime />` in the root layout.
 *
 * ONE stream is kept, for the role of the ACTIVE mode (a person looks at one
 * side of the app at a time; the server allows 8 streams per user but the
 * other role is a different account). The other role's unread count is as
 * fresh as its last visit and catches up through `ready` when the mode switches.
 */
import { AppState, type AppStateStatus } from 'react-native';

import { isApiError } from '@/api';
import { queryClient } from '@/api/query-client';
import { logger } from '@/lib/logger';
import { useSessionStore, type Role } from '@/session';

import { fetchUnreadCount, refreshNotificationLists } from './api';
import { parseStreamEvent, type StreamEventName } from './inbox.logic';
import { registerPushDevice, unregisterPushDevice } from './push';
import { openNotificationStream, type OpenStream } from './sse';
import { emitNotification, useNotificationsStore } from './store';
import { initialStreamState, streamReducer, type StreamAction, type StreamEvent, type StreamState } from './stream-machine';

/** `unread-count` is polled this often while the stream is not open. */
export const POLL_MS = 60_000;
/** A stream that stayed open this long has "settled": earlier failures no longer lengthen the backoff. */
export const SETTLED_MS = 30_000;

const isForeground = (status: AppStateStatus | string | null | undefined): boolean => status === 'active';

let running: (() => void) | null = null;

/** Starts the runtime (idempotent) and returns the stop function. */
export const startNotificationsRuntime = (): (() => void) => {
  if (running) return running;

  let state: StreamState = initialStreamState(isForeground(AppState.currentState));
  let stream: OpenStream | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  const clearSettle = () => {
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = null;
  };

  const onStreamEvent = (role: Role, name: StreamEventName, data: string | null) => {
    if (name === 'revoke') return dispatch({ type: 'revoked' });
    const event = parseStreamEvent(name, data);
    if (name === 'ready') {
      dispatch({ type: 'opened' });
      // Anything that arrived while the stream was closed (background, outage) is picked up now.
      void refreshNotificationLists(queryClient, role);
    }
    if (!event) return;
    if (event.type === 'notification') emitNotification(role, event.notification, event.unread);
    else useNotificationsStore.getState().dispatch(role, event);
    // Read on another device, or a new row: the cached lists are out of date.
    if (name !== 'ready') void refreshNotificationLists(queryClient, role);
  };

  const probe = (role: Role) => {
    fetchUnreadCount(role).then(
      () => dispatch({ type: 'probe-ok' }),
      // 401: the API client has already signed the role out (onUnauthorized).
      (e: unknown) => dispatch({ type: isApiError(e) && e.status === 401 ? 'probe-unauthorized' : 'probe-failed' }),
    );
  };

  const run = (action: StreamAction) => {
    switch (action.type) {
      case 'connect': {
        stream?.close();
        const { role } = action;
        const opened = openNotificationStream(action.token, {
          onEvent: (name, data) => {
            if (stream === opened) onStreamEvent(role, name, data);
          },
          onDown: (status) => {
            if (stream !== opened) return;
            stream = null;
            dispatch({ type: 'failed', status });
          },
        });
        stream = opened;
        break;
      }
      case 'disconnect':
        stream?.close();
        stream = null;
        clearSettle();
        for (const role of ['buyer', 'seller'] as const) useNotificationsStore.getState().setLive(role, false);
        break;
      case 'schedule-retry':
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = setTimeout(() => {
          retryTimer = null;
          dispatch({ type: 'retry-due' });
        }, action.delayMs);
        break;
      case 'cancel-retry':
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = null;
        break;
      case 'probe':
        probe(action.role);
        break;
      case 'start-polling': {
        if (pollTimer) break;
        const { role } = action;
        pollTimer = setInterval(() => void fetchUnreadCount(role).catch(() => undefined), POLL_MS);
        break;
      }
      case 'stop-polling':
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = null;
        break;
      case 'register-push':
        void registerPushDevice(action.role).catch((e: unknown) => logger.debug('push registration failed', { error: String(e) }));
        break;
    }
  };

  function dispatch(event: StreamEvent): void {
    if (stopped) return;
    const step = streamReducer(state, event);
    const wasOpen = state.phase === 'open';
    state = step.state;
    step.actions.forEach(run);
    if (!wasOpen && state.phase === 'open' && state.role) {
      useNotificationsStore.getState().setLive(state.role, true);
      clearSettle();
      settleTimer = setTimeout(() => dispatch({ type: 'settled' }), SETTLED_MS);
    }
  }

  // Session → machine. A role that signed out loses its inbox (and, in M4, its push device).
  const syncSession = (now: ReturnType<typeof useSessionStore.getState>, before?: ReturnType<typeof useSessionStore.getState>) => {
    for (const role of ['buyer', 'seller'] as const) {
      if (before?.sessions[role] && !now.sessions[role]) {
        useNotificationsStore.getState().dispatch(role, { type: 'reset' });
        void unregisterPushDevice(role).catch(() => undefined);
      }
    }
    if (now.hydrated) dispatch({ type: 'session', role: now.mode, token: now.sessions[now.mode]?.token ?? null });
  };
  syncSession(useSessionStore.getState());
  const stopSession = useSessionStore.subscribe(syncSession);

  const appState = AppState.addEventListener('change', (status) => {
    const foreground = isForeground(status);
    dispatch({ type: foreground ? 'foreground' : 'background' });
    // Back in front without a stream yet: show a fresh count at once instead of waiting for `ready`.
    if (foreground && state.role && state.token && state.phase !== 'open') void fetchUnreadCount(state.role).catch(() => undefined);
  });

  const stop = () => {
    if (stopped) return;
    stopSession();
    appState.remove();
    (['disconnect', 'cancel-retry', 'stop-polling'] as const).forEach((type) => run({ type }));
    stopped = true;
    running = null;
  };
  running = stop;
  return stop;
};
