/** Change phone / email — pure input rules (tested). The API stays the judge. */
import { phoneProblem, toApiPhone, type PhoneKind } from '@/lib/phone';

export const EMAIL_MAX = 254;

/** Lower-cased, trimmed — the form the API stores and sends codes to. */
export const normalizeEmail = (raw: string): string => raw.trim().toLowerCase();

export const emailProblem = (raw: string): string | null => {
  const email = normalizeEmail(raw);
  if (!email) return 'Enter your email address';
  if (email.length > EMAIL_MAX || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Enter a valid email address';
  return null;
};

export type ContactInput = { kind: 'email'; value: string } | { kind: 'phone'; value: string; phoneKind: PhoneKind };

/** A message for the field, or null when the new value can be sent. */
export const contactProblem = (input: ContactInput): string | null => (input.kind === 'email' ? emailProblem(input.value) : phoneProblem(input.value, input.phoneKind));

/** The value `…/start` and `…/confirm` must BOTH receive (the code is bound to it). */
export const contactApiValue = (input: ContactInput): string | null =>
  input.kind === 'email' ? (emailProblem(input.value) ? null : normalizeEmail(input.value)) : toApiPhone(input.value, input.phoneKind);
