/**
 * One place for logging. Development: console. Release: silent, except
 * `reportError`, which is where a crash reporter gets wired in (M4).
 * Never log tokens, passwords, OTP codes or phone numbers.
 */
type Fields = Record<string, unknown>;

const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

export const logger = {
  debug: (message: string, fields?: Fields): void => {
    if (isDev) console.log(`[sm] ${message}`, fields ?? '');
  },
  info: (message: string, fields?: Fields): void => {
    if (isDev) console.info(`[sm] ${message}`, fields ?? '');
  },
  warn: (message: string, fields?: Fields): void => {
    if (isDev) console.warn(`[sm] ${message}`, fields ?? '');
  },
  error: (message: string, error?: unknown, fields?: Fields): void => {
    if (isDev) console.error(`[sm] ${message}`, error ?? '', fields ?? '');
  },
};

type ErrorSink = (error: unknown, context?: Fields) => void;
let sink: ErrorSink | null = null;

/** Plug a crash reporter in here (M4). */
export const setErrorSink = (next: ErrorSink | null): void => {
  sink = next;
};

/** Unexpected errors (error boundary, failed bootstrap). */
export const reportError = (error: unknown, context?: Fields): void => {
  logger.error('unexpected error', error, context);
  try {
    sink?.(error, context);
  } catch {
    // a broken reporter must never break the app
  }
};
