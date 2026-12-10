/**
 * Form rules for the auth screens — pure, tested. They mirror the API so the
 * buyer sees the problem before the request (the API stays the judge).
 */
export const PASSWORD_MIN = 8;

/** New passwords: at least 8 characters and not all digits (the API's `passwordProblem`). */
export const newPasswordProblem = (password: string): string | null => {
  if (!password) return 'Choose a password';
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters`;
  if (/^\d+$/.test(password)) return 'Add a letter — a password of only digits is too easy to guess';
  return null;
};

/** Signing in: only "not empty" — older accounts may have shorter passwords. */
export const currentPasswordProblem = (password: string): string | null => (password ? null : 'Enter your password');

export const nameProblem = (name: string): string | null => {
  const n = name.trim();
  if (!n) return 'Enter your name';
  if (n.length < 2) return 'That name looks too short';
  if (n.length > 80) return 'Use 80 characters or fewer';
  return null;
};

export const otpProblem = (code: string, length = 6): string | null => (new RegExp(`^\\d{${length}}$`).test(code) ? null : `Enter the ${length}-digit code`);

/** The login route answers 401 with this wording for a guest-inquiry account that has no password yet. */
export const isNoPasswordYet = (message: string | null | undefined): boolean => /no password set/i.test(String(message ?? ''));

/** The register route answers 400 with this wording when the phone already has a real account. */
export const isPhoneTaken = (message: string | null | undefined): boolean => /already exists/i.test(String(message ?? ''));
