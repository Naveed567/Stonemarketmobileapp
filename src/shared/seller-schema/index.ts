/* eslint-disable */
// @generated — synced from the web repo (pakages/seller-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Seller model constants shared by the API, seller portal and admin console:
 * verticals, currencies, the versioned Seller Terms, the ISO country list
 * with dial codes, and E.164 phone helpers. No external dependency — the
 * phone rules are deliberately simple (E.164 shape), the picker supplies
 * the dial code.
 */

import { MACHINERY_TERMS } from "../machinery-schema";

/**
 * Seller product LINES. A seller declares lines at sign-up (requestedVerticals);
 * the admin approves each line separately (verticals). IMPORT is the legacy
 * value of BLOCKS — stored rows are rewritten by prisma/backfill-lines.ts and
 * every reader goes through normalizeVertical() until then.
 */
export const VERTICALS = ["STONE", "MACHINERY", "BLOCKS", "SERVICES", "SUPPLIES"] as const;
export type Vertical = (typeof VERTICALS)[number];
export const LEGACY_VERTICAL_ALIASES: Record<string, Vertical> = { IMPORT: "BLOCKS" };
export const normalizeVertical = (v: unknown): Vertical | null => {
  if (typeof v !== "string") return null;
  const u = v.toUpperCase();
  if ((VERTICALS as readonly string[]).includes(u)) return u as Vertical;
  return LEGACY_VERTICAL_ALIASES[u] ?? null;
};
/** Dedupe + alias-map a stored or submitted list. Empty → STONE (legacy rows). */
export const normalizeVerticals = (list: unknown, emptyMeansStone = true): Vertical[] => {
  const out: Vertical[] = [];
  for (const v of Array.isArray(list) ? list : []) {
    const n = normalizeVertical(v);
    if (n && !out.includes(n)) out.push(n);
  }
  return out.length || !emptyMeansStone ? out : ["STONE"];
};

export const VERTICAL_LABELS: Record<Vertical, string> = {
  STONE: "Stone — slabs & tiles",
  MACHINERY: "Machinery — new / used",
  BLOCKS: "Blocks — rough blocks for export / import",
  SERVICES: "Services — installation, polishing, edge work, etc.",
  SUPPLIES: "Supplies — tools, abrasives, chemicals & accessories",
};

export const VERTICAL_HINTS: Record<Vertical, string> = {
  STONE: "Marble, granite, onyx and tiles from a yard in Pakistan — listed in PKR. Includes stone furniture & decor.",
  MACHINERY: "Cutting, polishing and handling machines, new or used — anywhere in the world.",
  BLOCKS: "Rough quarry blocks by the tonne or m³ — Pakistani quarries selling abroad, or suppliers outside Pakistan selling in.",
  SERVICES: "Installation (mistri), polishing, cutting, transport & crane, design — booked through StoneMarket.",
  SUPPLIES: "Blades, segments, wire, polishing pads, adhesives, sealers, anchors, mesh and safety gear — anywhere in the world.",
};

/**
 * The sign-up list. Furniture is not a line of its own: it is approved
 * together with Stone, so a Furniture tick declares STONE.
 */
export interface SignupLine {
  key: Vertical | "FURNITURE";
  label: string;
  hint: string;
  /** which line the tick actually declares */
  declares: Vertical;
}
export type SignupLineKey = SignupLine["key"];
export const SIGNUP_LINES: readonly SignupLine[] = [
  { key: "STONE", label: "Stone — slabs & tiles", hint: "Marble, granite, onyx and tiles from a yard in Pakistan — listed in PKR.", declares: "STONE" },
  { key: "FURNITURE", label: "Stone furniture & decor", hint: "Tables, basins, fountains, decor — approved together with Stone.", declares: "STONE" },
  { key: "BLOCKS", label: VERTICAL_LABELS.BLOCKS, hint: VERTICAL_HINTS.BLOCKS, declares: "BLOCKS" },
  { key: "MACHINERY", label: VERTICAL_LABELS.MACHINERY, hint: VERTICAL_HINTS.MACHINERY, declares: "MACHINERY" },
  { key: "SERVICES", label: VERTICAL_LABELS.SERVICES, hint: VERTICAL_HINTS.SERVICES, declares: "SERVICES" },
  { key: "SUPPLIES", label: VERTICAL_LABELS.SUPPLIES, hint: VERTICAL_HINTS.SUPPLIES, declares: "SUPPLIES" },
];

export interface LineFlags {
  blocks: boolean;
  services: boolean;
  /** FEATURE_SUPPLIES — optional so older callers read as "off". */
  supplies?: boolean;
}

/**
 * Which lines a seller in a given country may DECLARE. Stone is Pakistan-only
 * (domestic stock, PKR). Services are on-site work in Pakistan. Machinery and
 * Blocks are worldwide — a foreign Blocks account stays pending until the
 * admin approves it. Supplies are worldwide too (behind FEATURE_SUPPLIES).
 * A tick is a declaration; approval is per line.
 */
export const declarableLines = (country: string | null | undefined, flags: LineFlags): Vertical[] => {
  const pk = (country ?? "PK").toUpperCase() === "PK";
  const out: Vertical[] = [];
  if (pk) out.push("STONE");
  if (flags.blocks) out.push("BLOCKS");
  out.push("MACHINERY");
  if (pk && flags.services) out.push("SERVICES");
  if (flags.supplies) out.push("SUPPLIES");
  return out;
};
/** Sign-up rows for a country (Furniture shown with Stone). */
export const signupLinesFor = (country: string | null | undefined, flags: LineFlags): SignupLine[] => {
  const allowed = declarableLines(country, flags);
  return SIGNUP_LINES.filter((l) => allowed.includes(l.declares));
};

/** Compatibility wrapper for callers that still pass the import flag. */
export const verticalsForCountry = (country: string | null | undefined, blocksEnabled = false): Vertical[] =>
  declarableLines(country, { blocks: blocksEnabled, services: false });
export const verticalAllowed = (v: Vertical | string, country: string | null | undefined, flags: LineFlags | boolean = false): boolean => {
  const n = normalizeVertical(v);
  if (!n) return false;
  const f: LineFlags = typeof flags === "boolean" ? { blocks: flags, services: false } : flags;
  return declarableLines(country, f).includes(n);
};
/** Error text shared by the API guards. */
export const verticalCountryError = (v: Vertical | string, country?: string | null): string => {
  const n = normalizeVertical(v) ?? "STONE";
  const pk = (country ?? "PK").toUpperCase() === "PK";
  if (n === "STONE") return "Domestic stone listings are for Pakistan-based sellers";
  if (n === "SERVICES") return pk ? "Services are not open yet" : "Services are for providers based in Pakistan";
  if (n === "BLOCKS") return "Blocks are not open yet — machinery is available now";
  if (n === "SUPPLIES") return "Supplies are not open yet — machinery is available now";
  return "That line is not available for this account";
};

/* ---------------- Per-line terms (versioned, accepted before the first listing) ---------------- */

export const BLOCKS_TERMS = {
  version: "2026-10",
  title: "StoneMarket Blocks Terms",
  points: [
    "Blocks are quoted per tonne or per m³ on the stated incoterm (EXW quarry / FOB port). StoneMarket issues the buyer's quotation; you confirm availability and price with StoneMarket before any order.",
    "Buyers reach you only through StoneMarket. You will not receive buyer contact details before a deal is confirmed, and you agree not to solicit StoneMarket buyers directly.",
    "StoneMarket's commission is agreed per deal and recorded with the inquiry before the buyer is introduced.",
    "You confirm you own or are authorised to sell the blocks listed, and that the stone type, grade, dimensions, weight and video are accurate.",
    "Listings are reviewed before going live and may be paused or removed if inaccurate, unavailable or in breach of these terms.",
  ],
} as const;

export const SERVICES_TERMS = {
  version: "2026-10",
  title: "StoneMarket Services Terms",
  points: [
    "Every job comes to you through StoneMarket. Buyers introduced by StoneMarket are StoneMarket's buyers: you agree not to arrange, quote or take payment for work with them outside StoneMarket.",
    "StoneMarket's fee is agreed per job and shown to you in the quote before you accept it. It depends on the type and size of the work. You receive the agreed labour amount minus that fee after the buyer confirms completion.",
    "The buyer pays an advance to StoneMarket before you are assigned; the balance is collected by StoneMarket on completion. You never collect money from the buyer directly.",
    "You are responsible for the quality of your workmanship and for your team on site. Disputes are reviewed by StoneMarket; its decision on the job record is final.",
    "Your phone number is never shown publicly. StoneMarket shares the job address and the buyer's first name and phone with you only once you are assigned.",
    "Profiles and portfolio items are reviewed before going live and may be paused or removed if inaccurate or in breach of these terms.",
  ],
} as const;

export const SUPPLIES_TERMS = {
  version: "2026-12",
  title: "StoneMarket Supplies Terms",
  points: [
    "StoneMarket lists your tools, abrasives, chemicals and accessories and handles every buyer inquiry; buyers reach you only through StoneMarket and you agree not to solicit them directly.",
    "StoneMarket's commission is agreed per deal and recorded with the inquiry before the buyer is introduced.",
    "Your price, unit, minimum order and stock must be current. Tell StoneMarket (or update the listing) as soon as a product is out of stock or the price changes.",
    "You confirm the products are genuine and that the brand, model, country of manufacture and specifications you list are accurate. Never list counterfeit or relabelled goods.",
    "Chemicals must carry their maker's label and safety information; you are responsible for packing and transporting them safely.",
    "Listings are reviewed before going live and may be paused or removed if inaccurate, unavailable or in breach of these terms.",
  ],
} as const;

export interface LineTermsText {
  version: string;
  title: string;
  points: readonly string[];
}
export type TermsLine = "MACHINERY" | "BLOCKS" | "SERVICES" | "SUPPLIES";
export const TERMS_LINES: readonly TermsLine[] = ["MACHINERY", "BLOCKS", "SERVICES", "SUPPLIES"];
export const LINE_TERMS: Record<TermsLine, LineTermsText> = {
  MACHINERY: MACHINERY_TERMS,
  BLOCKS: BLOCKS_TERMS,
  SERVICES: SERVICES_TERMS,
  SUPPLIES: SUPPLIES_TERMS,
};
export const isTermsLine = (v: string): v is TermsLine => (TERMS_LINES as readonly string[]).includes(v);

export interface LineTermsRecord {
  line: string;
  version: string;
  acceptedAt: string | Date;
}
/** True when the seller has accepted the CURRENT version of that line's terms. */
export const lineTermsCurrent = (records: LineTermsRecord[] | null | undefined, line: TermsLine): boolean =>
  !!records?.some((r) => normalizeVertical(r.line) === line && r.version === LINE_TERMS[line].version);

export const CURRENCIES = ["PKR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

/**
 * Seller Terms — ONE versioned text. Sellers accept in-app at onboarding
 * (recorded as termsVersion + termsAcceptedAt). Bump the version whenever
 * the wording changes; the admin console flags sellers on an older version.
 */
export const SELLER_TERMS = {
  version: "2026-09",
  title: "StoneMarket Seller Terms",
  points: [
    "StoneMarket lists your stock and handles every buyer inquiry. Buyers contact you only through StoneMarket; you will not receive buyer contact details before a deal is confirmed, and you agree not to solicit StoneMarket buyers directly.",
    "You confirm you own the goods listed, or are authorised to sell them, and that descriptions, condition, quantities, prices and media are accurate to the best of your knowledge.",
    "Stone (Pakistan): orders are managed by StoneMarket under its buyer guarantee — StoneMarket collects the buyer's advance and pays you on dispatch as agreed per order.",
    "Machinery: StoneMarket introduces buyers and may arrange visits. A commission of 3% of the final sale price is payable to StoneMarket when a buyer introduced by StoneMarket completes a purchase.",
    "Imported stone: StoneMarket acts as agent or importer per deal. You quote in USD on the stated terms (EXW / FOB / CIF); StoneMarket issues the buyer's quotation and confirms any commission or margin with you before an order is placed.",
    "Listings are reviewed before going live and may be paused or removed if inaccurate, unavailable or in breach of these terms.",
    "These terms are governed by the laws of Pakistan. StoneMarket is an intermediary; contracts of sale are between you and the buyer unless StoneMarket expressly acts as importer of record.",
  ],
} as const;

/* ---------------- Countries (ISO-3166 alpha-2 + dial code) ---------------- */

export interface Country {
  code: string;
  name: string;
  dial: string;
}

export const COUNTRIES: readonly Country[] = [
  { code: "PK", name: "Pakistan", dial: "92" },
  { code: "AF", name: "Afghanistan", dial: "93" }, { code: "AL", name: "Albania", dial: "355" }, { code: "DZ", name: "Algeria", dial: "213" },
  { code: "AO", name: "Angola", dial: "244" }, { code: "AR", name: "Argentina", dial: "54" }, { code: "AM", name: "Armenia", dial: "374" },
  { code: "AU", name: "Australia", dial: "61" }, { code: "AT", name: "Austria", dial: "43" }, { code: "AZ", name: "Azerbaijan", dial: "994" },
  { code: "BH", name: "Bahrain", dial: "973" }, { code: "BD", name: "Bangladesh", dial: "880" }, { code: "BY", name: "Belarus", dial: "375" },
  { code: "BE", name: "Belgium", dial: "32" }, { code: "BO", name: "Bolivia", dial: "591" }, { code: "BA", name: "Bosnia and Herzegovina", dial: "387" },
  { code: "BR", name: "Brazil", dial: "55" }, { code: "BG", name: "Bulgaria", dial: "359" }, { code: "KH", name: "Cambodia", dial: "855" },
  { code: "CM", name: "Cameroon", dial: "237" }, { code: "CA", name: "Canada", dial: "1" }, { code: "CL", name: "Chile", dial: "56" },
  { code: "CN", name: "China", dial: "86" }, { code: "CO", name: "Colombia", dial: "57" }, { code: "HR", name: "Croatia", dial: "385" },
  { code: "CY", name: "Cyprus", dial: "357" }, { code: "CZ", name: "Czechia", dial: "420" }, { code: "DK", name: "Denmark", dial: "45" },
  { code: "EG", name: "Egypt", dial: "20" }, { code: "ET", name: "Ethiopia", dial: "251" }, { code: "FI", name: "Finland", dial: "358" },
  { code: "FR", name: "France", dial: "33" }, { code: "GE", name: "Georgia", dial: "995" }, { code: "DE", name: "Germany", dial: "49" },
  { code: "GH", name: "Ghana", dial: "233" }, { code: "GR", name: "Greece", dial: "30" }, { code: "HK", name: "Hong Kong", dial: "852" },
  { code: "HU", name: "Hungary", dial: "36" }, { code: "IN", name: "India", dial: "91" }, { code: "ID", name: "Indonesia", dial: "62" },
  { code: "IR", name: "Iran", dial: "98" }, { code: "IQ", name: "Iraq", dial: "964" }, { code: "IE", name: "Ireland", dial: "353" },
  { code: "IT", name: "Italy", dial: "39" }, { code: "JP", name: "Japan", dial: "81" }, { code: "JO", name: "Jordan", dial: "962" },
  { code: "KZ", name: "Kazakhstan", dial: "7" }, { code: "KE", name: "Kenya", dial: "254" }, { code: "KW", name: "Kuwait", dial: "965" },
  { code: "KG", name: "Kyrgyzstan", dial: "996" }, { code: "LB", name: "Lebanon", dial: "961" }, { code: "LY", name: "Libya", dial: "218" },
  { code: "MY", name: "Malaysia", dial: "60" }, { code: "MV", name: "Maldives", dial: "960" }, { code: "MX", name: "Mexico", dial: "52" },
  { code: "MA", name: "Morocco", dial: "212" }, { code: "MZ", name: "Mozambique", dial: "258" }, { code: "MM", name: "Myanmar", dial: "95" },
  { code: "NA", name: "Namibia", dial: "264" }, { code: "NP", name: "Nepal", dial: "977" }, { code: "NL", name: "Netherlands", dial: "31" },
  { code: "NZ", name: "New Zealand", dial: "64" }, { code: "NG", name: "Nigeria", dial: "234" }, { code: "MK", name: "North Macedonia", dial: "389" },
  { code: "NO", name: "Norway", dial: "47" }, { code: "OM", name: "Oman", dial: "968" }, { code: "PE", name: "Peru", dial: "51" },
  { code: "PH", name: "Philippines", dial: "63" }, { code: "PL", name: "Poland", dial: "48" }, { code: "PT", name: "Portugal", dial: "351" },
  { code: "QA", name: "Qatar", dial: "974" }, { code: "RO", name: "Romania", dial: "40" }, { code: "RU", name: "Russia", dial: "7" },
  { code: "SA", name: "Saudi Arabia", dial: "966" }, { code: "RS", name: "Serbia", dial: "381" }, { code: "SG", name: "Singapore", dial: "65" },
  { code: "SK", name: "Slovakia", dial: "421" }, { code: "SI", name: "Slovenia", dial: "386" }, { code: "ZA", name: "South Africa", dial: "27" },
  { code: "KR", name: "South Korea", dial: "82" }, { code: "ES", name: "Spain", dial: "34" }, { code: "LK", name: "Sri Lanka", dial: "94" },
  { code: "SD", name: "Sudan", dial: "249" }, { code: "SE", name: "Sweden", dial: "46" }, { code: "CH", name: "Switzerland", dial: "41" },
  { code: "SY", name: "Syria", dial: "963" }, { code: "TW", name: "Taiwan", dial: "886" }, { code: "TJ", name: "Tajikistan", dial: "992" },
  { code: "TZ", name: "Tanzania", dial: "255" }, { code: "TH", name: "Thailand", dial: "66" }, { code: "TN", name: "Tunisia", dial: "216" },
  { code: "TR", name: "Turkey", dial: "90" }, { code: "TM", name: "Turkmenistan", dial: "993" }, { code: "UG", name: "Uganda", dial: "256" },
  { code: "UA", name: "Ukraine", dial: "380" }, { code: "AE", name: "United Arab Emirates", dial: "971" }, { code: "GB", name: "United Kingdom", dial: "44" },
  { code: "US", name: "United States", dial: "1" }, { code: "UY", name: "Uruguay", dial: "598" }, { code: "UZ", name: "Uzbekistan", dial: "998" },
  { code: "VE", name: "Venezuela", dial: "58" }, { code: "VN", name: "Vietnam", dial: "84" }, { code: "YE", name: "Yemen", dial: "967" },
  { code: "ZM", name: "Zambia", dial: "260" }, { code: "ZW", name: "Zimbabwe", dial: "263" },
];

export const COUNTRY_CODES: readonly string[] = COUNTRIES.map((c) => c.code);
export const countryByCode = (code: string): Country | undefined =>
  COUNTRIES.find((c) => c.code === code.toUpperCase());
export const countryName = (code: string): string => countryByCode(code)?.name ?? code;

/** "PK" → 🇵🇰 via regional indicator symbols. */
export const flagEmoji = (code: string): string =>
  code
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));

/* ---------------- Phones ---------------- */

/** E.164: "+" then 7–15 digits, no leading zero after the country code. */
export const E164_RE = /^\+[1-9]\d{6,14}$/;

/**
 * Build an E.164 number from a dial code and a nationally-formatted number
 * ("+92" + "03001234567" → "+923001234567"). Strips spaces, dashes and a
 * single leading trunk zero. Returns null when the result isn't E.164.
 */
export const toE164 = (dial: string, national: string): string | null => {
  const digits = national.replace(/[^\d]/g, "").replace(/^0+/, "");
  const e164 = `+${dial}${digits}`;
  return E164_RE.test(e164) ? e164 : null;
};

/**
 * Any stored / typed phone → E.164 for SMS delivery, or null.
 * "+…" and "00…" are international; a national number with a trunk zero
 * ("03001234567") or without one ("3001234567") gets `defaultCountryCode`;
 * a number already starting with that code ("923001234567") gets its "+".
 */
export const normalizeE164 = (raw: string | null | undefined, defaultCountryCode = "92"): string | null => {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const cc = String(defaultCountryCode).replace(/[^\d]/g, "") || "92";
  const digits = s.replace(/[^\d]/g, "");
  if (!digits) return null;
  let e164: string;
  if (/^\s*\+/.test(s)) e164 = `+${digits}`;
  else if (digits.startsWith("00")) e164 = `+${digits.slice(2)}`;
  else if (digits.startsWith("0")) e164 = `+${cc}${digits.replace(/^0+/, "")}`;
  else if (digits.startsWith(cc) && digits.length >= cc.length + 9) e164 = `+${digits}`;
  else e164 = `+${cc}${digits}`;
  return E164_RE.test(e164) ? e164 : null;
};

/** Login/register-side shape: a PK local number (03…) OR any E.164. */
export const PHONE_INPUT_RE = /^(03\d{9}|\+[1-9]\d{6,14})$/;

/** Pakistani local "03…" for the account phone (keeps existing PK logins identical). */
export const isPakistanLocal = (phone: string) => /^03\d{9}$/.test(phone.replace(/[^\d]/g, ""));
