/* eslint-disable */
// @generated — synced from the web repo (apps/user-ui/src/utils/measure.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Measurement-sheet parser + calculator state serialisation.
 *
 * The sheet mirrors the mistri's paper parchi: one measurement per line —
 * "36 x 9", "36+9", "36 9 2" (third number = quantity), or "36 x 9 = 4"
 * (quantity after =). Each SECTION chooses its unit: inches (default, the
 * parchi convention) or feet (room-size sheets). Urdu-Indic digits are
 * accepted. A line that can't be parsed is flagged with a Roman Urdu hint
 * and excluded from totals — the sheet itself never fails.
 */

/** Unit a sheet section is written in. Inches is the default and the legacy behaviour. */
export type SheetUnit = 'in' | 'ft';
export const SHEET_UNIT_LABELS: Record<SheetUnit, string> = { in: 'inch', ft: 'feet' };
export const asSheetUnit = (u: unknown): SheetUnit => (u === 'ft' ? 'ft' : 'in');

/** ٠١٢٣٤٥٦٧٨٩ (Arabic-Indic) and ۰۱۲۳۴۵۶۷۸۹ (Extended, Urdu) → ASCII. */
export const normalizeDigits = (s: string): string =>
  s.replace(/[٠-٩۰-۹]/g, (d) => {
    const code = d.charCodeAt(0);
    const zero = code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - zero);
  });

export interface ParsedLine {
  raw: string;
  /** false = unparseable; excluded from totals, hint shown inline. */
  ok: boolean;
  /** Length / width exactly as typed, in the section's unit. */
  length: number;
  width: number;
  unit: SheetUnit;
  qty: number;
  sqft: number;
}

const num = (token: string): number | null => {
  if (!/^\d+(\.\d+)?$/.test(token)) return null;
  const n = parseFloat(token);
  return n > 0 ? n : null;
};

/** Parse one line; returns null for blank lines (ignored entirely). */
export const parseMeasurementLine = (raw: string, unit: SheetUnit = 'in'): ParsedLine | null => {
  const s = normalizeDigits(raw).trim();
  if (!s) return null;
  const bad: ParsedLine = { raw, ok: false, length: 0, width: 0, unit, qty: 0, sqft: 0 };

  // "36 x 9 = 4" — quantity after the equals sign.
  let main = s;
  let qtyFromEq: number | null = null;
  const eqParts = s.split('=');
  if (eqParts.length === 2) {
    main = eqParts[0];
    qtyFromEq = num(eqParts[1].trim());
    if (qtyFromEq === null) return bad;
  } else if (eqParts.length > 2) {
    return bad;
  }

  // Separators: + x × * or whitespace, any run of them.
  const tokens = main.split(/[+x×*\s]+/i).filter(Boolean);
  const numbers = tokens.map(num);
  if (numbers.some((n) => n === null)) return bad;
  const nums = numbers as number[];

  let length: number, width: number, qty: number;
  if (qtyFromEq !== null) {
    if (nums.length !== 2) return bad;
    [length, width] = nums;
    qty = qtyFromEq;
  } else if (nums.length === 2) {
    [length, width] = nums;
    qty = 1;
  } else if (nums.length === 3) {
    [length, width, qty] = nums;
  } else {
    return bad;
  }

  // inch × inch → ÷144; ft × ft is already square feet.
  const area = unit === 'ft' ? length * width : (length * width) / 144;
  const sqft = area * qty;
  return { raw, ok: true, length, width, unit, qty, sqft };
};

/** Parse a whole sheet in one unit; blank lines dropped, order preserved. */
export const parseSheet = (text: string, unit: SheetUnit = 'in'): ParsedLine[] =>
  text
    .split('\n')
    .map((line) => parseMeasurementLine(line, unit))
    .filter((l): l is ParsedLine => l !== null);

export const sheetSqft = (lines: ParsedLine[]): number =>
  lines.reduce((sum, l) => (l.ok ? sum + l.sqft : sum), 0);

/* ---------------- URL state (base64url of JSON) ---------------- */

export const encodeCalcState = (state: unknown): string => {
  try {
    const json = JSON.stringify(state);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
};

export const decodeCalcState = <T>(encoded: string): T | null => {
  try {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
};

/* ---------------- Shared constants ---------------- */

/** 1 marla = 225 sq ft (25 sq yd convention) — shown as an assumption. */
export const MARLA_SQFT = 225;
/** 1 kanal = 20 marla. */
export const KANAL_MARLA = 20;
/** Covered area ≈ 78% of plot area per floor — shown as an assumption. */
export const COVERED_FACTOR = 0.78;
/** Rate older than this gets a "rate may have changed" badge. */
export const RATE_STALE_DAYS = 14;
/** Rate older than this is "to be confirmed" and left out of the PKR total. */
export const RATE_UNCONFIRMED_DAYS = 30;

export const daysSince = (iso: string): number =>
  Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
