/**
 * Phone input rules. The API stores Pakistani numbers as "03XXXXXXXXX" and
 * looks a login up under both "03…" and "92…" (`phoneVariants` on the server);
 * other countries sign in with the international number.
 */
export type PhoneKind = 'pk' | 'intl';

const digitsOnly = (raw: string): string => raw.replace(/\D/g, '');

/** Guess the kind from what was typed (a leading "+" that is not +92 = international). */
export const phoneKindOf = (raw: string): PhoneKind => {
  const t = raw.trim();
  if (t.startsWith('+') && !t.replace(/[\s-]/g, '').startsWith('+92')) return 'intl';
  return 'pk';
};

/** "+92 300 1234567" · "923001234567" · "0092…" · "3001234567" → "03001234567". Null when it is not a PK mobile number. */
export const normalizePkPhone = (raw: string): string | null => {
  let d = digitsOnly(raw);
  if (d.startsWith('0092')) d = d.slice(4);
  else if (d.startsWith('92') && d.length === 12) d = d.slice(2);
  if (d.length === 10 && d.startsWith('3')) d = `0${d}`;
  return /^03\d{9}$/.test(d) ? d : null;
};

/** "+971 50 123 4567" → "+971501234567". Null unless 8–15 digits after the plus. */
export const normalizeIntlPhone = (raw: string): string | null => {
  const t = raw.trim();
  const d = digitsOnly(t);
  if (!t.startsWith('+') && !t.startsWith('00')) return null;
  const body = t.startsWith('00') ? d.slice(2) : d;
  return /^[1-9]\d{7,14}$/.test(body) ? `+${body}` : null;
};

/** The value to send to the API, or null when the number is not valid for its kind. */
export const toApiPhone = (raw: string, kind: PhoneKind): string | null =>
  kind === 'pk' ? normalizePkPhone(raw) : normalizeIntlPhone(raw);

/** A message for the field, or null when the number is fine. */
export const phoneProblem = (raw: string, kind: PhoneKind): string | null => {
  if (!raw.trim()) return 'Enter your phone number';
  if (toApiPhone(raw, kind)) return null;
  return kind === 'pk'
    ? 'Enter a mobile number like 0300 1234567'
    : 'Enter the number with its country code, like +971 50 123 4567';
};

/** "03001234567" → "0300 1234567" (display only). */
export const formatPhoneForDisplay = (stored: string | null | undefined): string => {
  const s = String(stored ?? '');
  if (/^03\d{9}$/.test(s)) return `${s.slice(0, 4)} ${s.slice(4)}`;
  if (/^92\d{10}$/.test(s)) return `+92 ${s.slice(2, 5)} ${s.slice(5)}`;
  if (/^\d{8,15}$/.test(s)) return `+${s}`;
  return s;
};
