/** Dates and money for seller screens — pure. Dates are shown in Pakistan time, like the web. */

const safeDate = (iso: string | Date | null | undefined): Date | null => {
  if (!iso) return null;
  const d = iso instanceof Date ? iso : new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Pakistan has no daylight saving: UTC+5 all year — no Intl needed (Hermes' Intl is slow and partial). */
const pk = (d: Date) => new Date(d.getTime() + 5 * 3600_000);

/** "5 Dec 2026" */
export const formatDate = (iso: string | Date | null | undefined): string => {
  const d = safeDate(iso);
  if (!d) return '';
  const p = pk(d);
  return `${p.getUTCDate()} ${MONTHS[p.getUTCMonth()]} ${p.getUTCFullYear()}`;
};

/** "5 Dec, 3:07 pm" */
export const formatDateTime = (iso: string | Date | null | undefined): string => {
  const d = safeDate(iso);
  if (!d) return '';
  const p = pk(d);
  const h = p.getUTCHours();
  return `${p.getUTCDate()} ${MONTHS[p.getUTCMonth()]}, ${h % 12 || 12}:${String(p.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

/** "just now", "12m ago", "3h ago", "2d ago", then the date. `now` is passed in tests. */
export const timeAgo = (iso: string | Date | null | undefined, now: number = Date.now()): string => {
  const d = safeDate(iso);
  if (!d) return '';
  const seconds = Math.floor((now - d.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(d);
};

const group = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "1,250" */
export const formatCount = (n: number | null | undefined): string => group(typeof n === 'number' && Number.isFinite(n) ? n : 0);

/** "Rs 12,500" (PKR) / "USD 1,200" — whole numbers, no conversion. */
export const formatMoney = (amount: number | null | undefined, currency: string | null | undefined = 'PKR'): string => {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return `${!currency || currency === 'PKR' ? 'Rs' : currency} ${group(amount)}`;
};

/** "per_sqft" → "Per sqft" for enum values that have no label in the shared schema. */
export const labelize = (value: string | null | undefined): string => {
  const words = String(value ?? '').replace(/_/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
};

/** Whole number from a text field; null when empty or not a number. */
export const toInt = (text: string | null | undefined): number | null => {
  const clean = String(text ?? '').replace(/[,\s]/g, '');
  if (!/^\d+$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isSafeInteger(n) ? n : null;
};

/** Decimal from a text field ("2.5"); null when empty or not a number. */
export const toNumber = (text: string | null | undefined): number | null => {
  const clean = String(text ?? '').replace(/[,\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
};

/** Number → text for an input ("" for null). */
export const numText = (n: number | null | undefined): string => (typeof n === 'number' && Number.isFinite(n) ? String(n) : '');

/** Trimmed text or null (what the API reads as "clear this field"). */
export const textOrNull = (text: string | null | undefined): string | null => {
  const v = String(text ?? '').trim();
  return v ? v : null;
};
