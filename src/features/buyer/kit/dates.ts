/** Dates as the buyer site shows them: Pakistan time, whatever the phone's zone. Pure (tested). */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PK_OFFSET_MS = 5 * 60 * 60 * 1000;

const pkParts = (iso: string | number | Date | null | undefined) => {
  if (iso === null || iso === undefined || iso === '') return null;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms + PK_OFFSET_MS);
  return { day: d.getUTCDate(), month: d.getUTCMonth(), year: d.getUTCFullYear(), hours: d.getUTCHours(), minutes: d.getUTCMinutes(), key: `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}` };
};

/** "9 Dec 2026" ("" for a bad date). */
export const formatDate = (iso: string | number | Date | null | undefined): string => {
  const p = pkParts(iso);
  return p ? `${p.day} ${MONTHS[p.month]} ${p.year}` : '';
};

/** "3:05 pm". */
export const formatTime = (iso: string | number | Date | null | undefined): string => {
  const p = pkParts(iso);
  if (!p) return '';
  const h = p.hours % 12 || 12;
  return `${h}:${String(p.minutes).padStart(2, '0')} ${p.hours < 12 ? 'am' : 'pm'}`;
};

/** "9 Dec 2026, 3:05 pm". */
export const formatDateTime = (iso: string | number | Date | null | undefined): string => {
  const date = formatDate(iso);
  return date ? `${date}, ${formatTime(iso)}` : '';
};

/** Chat-style stamp: "3:05 pm" today, "Yesterday", else "9 Dec" (+ year when it differs). */
export const formatStamp = (iso: string | number | Date | null | undefined, now: number = Date.now()): string => {
  const p = pkParts(iso);
  const today = pkParts(now);
  if (!p || !today) return '';
  if (p.key === today.key) return formatTime(iso);
  if (pkParts(now - 86_400_000)?.key === p.key) return 'Yesterday';
  return p.year === today.year ? `${p.day} ${MONTHS[p.month]}` : `${p.day} ${MONTHS[p.month]} ${p.year}`;
};

/** True when two instants fall on the same Pakistan day (day separators in threads). */
export const sameDay = (a: string | number | Date, b: string | number | Date): boolean => pkParts(a)?.key === pkParts(b)?.key;
