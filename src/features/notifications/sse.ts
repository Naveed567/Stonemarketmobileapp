import EventSource from 'react-native-sse';

import { apiBaseUrl, joinUrl } from '@/api';
import { env } from '@/config/env';

import type { StreamEventName } from './inbox.logic';

const EVENT_NAMES: readonly StreamEventName[] = ['ready', 'notification', 'read', 'read_all', 'revoke'];

export interface StreamHandlers {
  /** A named server event with its raw JSON text. */
  onEvent: (name: StreamEventName, data: string | null) => void;
  /** The connection failed or ended. `status` = the HTTP status when the server answered with an error. */
  onDown: (status?: number) => void;
}

export interface OpenStream {
  close: () => void;
}

/**
 * Opens `GET /api/notifications/stream` (SSE) with the mobile headers. The
 * caller owns reconnection: this wrapper reports "down" exactly once and
 * never reconnects by itself.
 *
 * react-native-sse reconnects on its own after a finished request (the server
 * sends `retry: 15000`); that automatic re-`open()` is intercepted and turned
 * into `onDown`, so a stream the server ended cleanly is also reported — up to
 * 15 s later, which is fine: errors and `revoke` are reported at once.
 */
export const openNotificationStream = (token: string, handlers: StreamHandlers): OpenStream => {
  let dead = false;
  const source = new EventSource<StreamEventName>(joinUrl(apiBaseUrl(), '/api/notifications/stream'), {
    headers: {
      Accept: 'text/event-stream',
      'x-client': 'mobile',
      'x-app-version': env.appVersion,
      'x-app-platform': env.platform,
      Authorization: `Bearer ${token}`,
    },
    timeout: 0, // a stream has no response timeout
    timeoutBeforeConnection: 0,
    pollingInterval: 15_000,
  });

  const close = () => {
    if (dead) return;
    dead = true;
    source.removeAllEventListeners();
    source.close();
  };
  const down = (status?: number) => {
    if (dead) return;
    close();
    handlers.onDown(status);
  };

  // The first open() is ours; any later one is the library trying to reconnect → the stream ended.
  const connect = source.open.bind(source);
  let opened = false;
  source.open = () => {
    if (dead) return;
    if (opened) return down();
    opened = true;
    connect();
  };

  for (const name of EVENT_NAMES) {
    source.addEventListener(name, (event) => {
      if (!dead) handlers.onEvent(name, event.data);
    });
  }
  source.addEventListener('error', (event) => down('xhrStatus' in event && event.xhrStatus > 0 ? event.xhrStatus : undefined));

  return { close };
};
