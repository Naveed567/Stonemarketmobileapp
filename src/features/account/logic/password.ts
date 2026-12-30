/**
 * Password rule for the account screens — pure, tested. Mirrors the API's
 * `passwordProblem` (pakages/libs/otp): at least 8 characters, at most 128, not
 * only digits, no space at either end — and different from the current one.
 * The API stays the judge; this only saves a round trip.
 */
import { newPasswordProblem } from '@/features/auth/validation';

export const PASSWORD_MAX = 128;
export const PASSWORD_HINT = 'At least 8 characters, not only digits.';

export const changedPasswordProblem = (next: string, current?: string | null): string | null => {
  const basic = newPasswordProblem(next);
  if (basic) return basic;
  if (next.length > PASSWORD_MAX) return `Use ${PASSWORD_MAX} characters or fewer`;
  if (/^\s|\s$/.test(next)) return 'The password cannot start or end with a space';
  if (current && next === current) return 'Choose a password different from your current one';
  return null;
};

export const repeatPasswordProblem = (next: string, repeat: string): string | null => (repeat === next ? null : 'The two passwords do not match');
