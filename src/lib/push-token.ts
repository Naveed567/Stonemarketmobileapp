/**
 * The Expo push token of this phone, once known (memory only — it is fetched
 * again on every start). Lives here, outside the notifications feature, so the
 * sign-out action can send it to `POST /api/auth/logout` without an import cycle.
 */
let current: string | null = null;

export const pushToken = {
  get: (): string | null => current,
  set: (token: string | null): void => {
    current = token;
  },
};
