/**
 * Reconnect delay of the notification stream: exponential with full-range
 * jitter, so phones that lost the same server do not all come back at once.
 * Pure — `random` is injected (tests pass a constant).
 */
export const BACKOFF_BASE_MS = 1_000;
export const BACKOFF_MAX_MS = 60_000;
/** Share of the delay that is randomised (0.5 → between 50 % and 100 % of the step). */
export const BACKOFF_JITTER = 0.5;

/** The un-jittered step: 1 s, 2 s, 4 s … capped at 60 s. `attempt` counts failures so far (0 = first retry). */
export const backoffStep = (attempt: number): number => {
  const n = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0;
  return Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.min(n, 16));
};

/** Delay before retry number `attempt` (0-based): between half the step and the whole step. */
export const backoffDelay = (attempt: number, random: () => number = Math.random): number => {
  const step = backoffStep(attempt);
  const r = Math.min(1, Math.max(0, random()));
  return Math.round(step * (1 - BACKOFF_JITTER + BACKOFF_JITTER * r));
};
