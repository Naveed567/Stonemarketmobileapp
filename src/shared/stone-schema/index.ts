/* eslint-disable */
// @generated — synced from the web repo (pakages/stone-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Stone profiles — the canonical hub model behind /stone/<slug>.
 *
 * PURE (no React, no Prisma): shared by the API (`@pakages/stone-schema`),
 * the buyer site and the admin console. Holds the slug rule, the colour
 * taxonomy for the colour hubs, URL builders and the hub maths (price by
 * city, grade sections). Unit-tested in stone-schema.test.ts.
 *
 * A profile owns one canonical slug plus alias slugs. A listing belongs to
 * exactly ONE hub (`assignHubs`): the hub owning the slug of its stoneName;
 * only when no hub owns that do its altNames count, and then the most
 * specific match wins (most words, then longest, then hub slug A→Z) —
 * listings are never modified.
 */

export const stoneSlug = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 60)
    .replace(/-+$/, "");

/**
 * Title-cases a stone name ONLY when the seller typed it all in lowercase
 * ("black marble" → "Black Marble"); mixed-case names are the seller's
 * spelling and stay untouched ("Black and Gold", "ONYX Supreme").
 */
const SMALL_WORDS = new Set(["and", "of", "de", "with"]);
export const displayCase = (name: string): string => {
  const trimmed = name.trim().replace(/\s+/g, " "); // "Red and White  Granite" → one space
  if (/[A-Z]/.test(trimmed)) return trimmed;
  return trimmed
    .split(/\s+/)
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
};

export const STONE_COLOURS = [
  "white", "black", "grey", "beige", "cream", "brown", "green", "pink", "red", "gold", "yellow", "blue", "multi",
] as const;
export type StoneColour = (typeof STONE_COLOURS)[number];
export const STONE_COLOUR_LABELS: Record<StoneColour, string> = {
  white: "White", black: "Black", grey: "Grey", beige: "Beige", cream: "Cream", brown: "Brown", green: "Green",
  pink: "Pink", red: "Red", gold: "Gold", yellow: "Yellow", blue: "Blue", multi: "Multicolour",
};
export const isStoneColour = (v: string): v is StoneColour => (STONE_COLOURS as readonly string[]).includes(v);

const COLOUR_WORDS: [RegExp, StoneColour][] = [
  [/\b(multi|rainbow)\b/, "multi"],
  [/\b(white|bianco|carrara|supreme|snow|ice|milky|panda)\b/, "white"],
  [/\b(black|nero|noir|galaxy|jet|commando|marquina|absolute)\b/, "black"],
  [/\b(grey|gray|silver|badal|silbatta|silwatta|steel)\b/, "grey"],
  [/\b(beige|botticina|boticina|perlino|travertine|sunny)\b/, "beige"],
  [/\b(cream|crema|chakwal|ivory)\b/, "cream"],
  [/\b(brown|chocolate|coffee|emperador|tan|wood)\b/, "brown"],
  [/\b(green|verde|hunza|jade|emerald|forest)\b/, "green"],
  [/\b(pink|rosa|rose|strawberry)\b/, "pink"],
  [/\b(red|ruby|cherry|maple)\b/, "red"],
  [/\b(gold|golden|indus)\b/, "gold"],
  [/\b(yellow)\b/, "yellow"],
  [/\b(blue|lavender)\b/, "blue"],
];
/** Best-guess colour from a stone name ("Ziarat White Marble" → white); null when nothing matches. */
export const colourFromName = (name: string): StoneColour | null => {
  const n = ` ${name.toLowerCase().replace(/[-_]/g, " ")} `;
  for (const [re, colour] of COLOUR_WORDS) if (re.test(n)) return colour;
  return null;
};

/** Colour for a typed stone name: its hub's colour (by slug or alias) wins, then the colour word in the name. */
export const colourForName = (
  name: string,
  bySlug: Map<string, { colour?: string | null; active?: boolean }>,
  aliasTo: Map<string, string>
): StoneColour | null => {
  const slug = stoneSlug(name);
  if (!slug) return null;
  const hub = bySlug.get(slug) ?? bySlug.get(aliasTo.get(slug) ?? "");
  if (hub?.colour && isStoneColour(hub.colour)) return hub.colour;
  return colourFromName(name);
};

export const STONE_HUB_CATEGORIES = ["marble", "granite", "onyx", "sandstone", "limestone", "travertine", "quartzite", "slate"] as const;

/** "Rawalpindi(Westridge)" → "rawalpindi" — same rule as the category-in-city landings. */
export const stoneCitySlug = (city: string): string =>
  city.split("(")[0].trim().toLowerCase().replace(/\s+/g, "-");
export const stoneHubPath = (slug: string): string => `/stone/${slug}`;
export const stoneCityPath = (slug: string, city: string): string => `/stone/${slug}/${stoneCitySlug(city)}`;
/** `/marble/white`; multi-word categories use the hyphen slug (`/sintered-stone/white`). */
export const colourHubPath = (category: string, colour: StoneColour): string => `/${category.replace(/_/g, "-")}/${colour}`;

export const STONE_PROFILE_LIMITS = {
  name: 80, intro: 6000, aliases: 60, sections: 12, sectionLabel: 40, faq: 10, faqQ: 200, faqA: 1500, related: 8,
} as const;

export interface StoneSectionDef { label: string; slugs: string[] }
export interface StoneFaqDef { q: string; a: string }

export interface StoneProfileLike {
  slug: string;
  name: string;
  category: string;
  colour?: string | null;
  aliases: string[];
  sections?: StoneSectionDef[];
  relatedSlugs?: string[];
}

export interface HubListingLike {
  stoneName: string;
  altNames?: string[] | null;
  city: string;
  priceAmount: number | null;
  priceUnit: string | null;
  priceType: string;
  /** Read only to keep the newer piece / outdoor types out of the per-sq-ft ranges. */
  productType?: string | null;
}

/** Product types whose prices never enter the per-sq-ft hub / city / rate-list
 *  ranges (pavers, kerbs, coping, columns, roof tiles, fireplaces, headstones).
 *  Mirrors OUTSIDE_SQFT_RANGE_TYPES in pakages/listing-schema (test checks). */
export const SQFT_RANGE_EXCLUDED_TYPES = ["paver", "kerb", "coping", "column_balustrade", "roof_tile", "fireplace", "monument"] as const;

/** Slug keys a listing answers to: its stoneName and every altName. */
export const listingSlugKeys = (l: { stoneName: string; altNames?: string[] | null }): string[] => {
  const keys = new Set<string>([stoneSlug(l.stoneName)]);
  for (const n of l.altNames ?? []) { const s = stoneSlug(n); if (s) keys.add(s); }
  return [...keys];
};

/** Every slug the profile owns (canonical first). */
export const profileSlugs = (p: Pick<StoneProfileLike, "slug" | "aliases">): string[] => [p.slug, ...p.aliases.filter((a) => a && a !== p.slug)];

/** True when one of the listing's slug keys is the profile's slug or alias (says nothing about which hub it is assigned to — see assignHubs). */
export const profileOwns = (p: Pick<StoneProfileLike, "slug" | "aliases">, l: { stoneName: string; altNames?: string[] | null }): boolean => {
  const owned = new Set(profileSlugs(p));
  return listingSlugKeys(l).some((k) => owned.has(k));
};

/**
 * Specificity of a matched key — more words first, then more characters.
 * "ziarat-grey-dark-marble" beats "ziarat-marble". Ties then go to the hub
 * slug that sorts first, so the result never depends on listing order or on
 * the order a seller typed the altNames.
 */
const moreSpecific = (a: { key: string; hub: string }, b: { key: string; hub: string }): boolean => {
  const wa = a.key.split("-").length, wb = b.key.split("-").length;
  if (wa !== wb) return wa > wb;
  if (a.key.length !== b.key.length) return a.key.length > b.key.length;
  return a.hub < b.hub;
};

/** slug → owning hub slug. A canonical slug always beats another profile's alias of the same text. */
export const ownerIndex = (profiles: Pick<StoneProfileLike, "slug" | "aliases">[]): Map<string, string> => {
  const owner = new Map<string, string>();
  for (const p of profiles) owner.set(p.slug, p.slug);
  const sorted = [...profiles].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of sorted) for (const a of p.aliases) if (a && !owner.has(a)) owner.set(a, p.slug);
  return owner;
};

/** The one hub a listing belongs to (null when nothing matches). */
export const hubFor = (owner: Map<string, string>, l: { stoneName: string; altNames?: string[] | null }): string | null => {
  const own = owner.get(stoneSlug(l.stoneName));
  if (own) return own;
  let best: { key: string; hub: string } | null = null;
  for (const n of l.altNames ?? []) {
    const key = stoneSlug(n);
    const hub = key ? owner.get(key) : undefined;
    if (!hub) continue;
    const cand = { key, hub };
    if (!best || moreSpecific(cand, best)) best = cand;
  }
  return best?.hub ?? null;
};

/** Hub slug → its listings (input order kept). Pass ACTIVE profiles only — a retired hub owns nothing. */
export const assignHubs = <L extends { stoneName: string; altNames?: string[] | null }>(profiles: Pick<StoneProfileLike, "slug" | "aliases">[], listings: L[]): Map<string, L[]> => {
  const owner = ownerIndex(profiles);
  const out = new Map<string, L[]>();
  for (const l of listings) {
    const hub = hubFor(owner, l);
    if (!hub) continue;
    const list = out.get(hub);
    if (list) list.push(l); else out.set(hub, [l]);
  }
  return out;
};

const perSqft = (l: HubListingLike): number | null =>
  l.priceType !== "on_request" && l.priceUnit === "per_sqft" && typeof l.priceAmount === "number" && l.priceAmount > 0 &&
  !(SQFT_RANGE_EXCLUDED_TYPES as readonly string[]).includes(l.productType ?? "")
    ? l.priceAmount
    : null;

export interface CityPriceRow { city: string; count: number; min: number | null; max: number | null }

/** Per base city: listing count and the per-sq-ft range (null when nothing is priced per sq ft). Sorted by count, then city. */
export const priceByCity = (listings: HubListingLike[]): CityPriceRow[] => {
  const rows = new Map<string, CityPriceRow>();
  for (const l of listings) {
    const city = l.city.split("(")[0].trim();
    const row = rows.get(city) ?? { city, count: 0, min: null, max: null };
    row.count++;
    const p = perSqft(l);
    if (p != null) { row.min = row.min == null ? p : Math.min(row.min, p); row.max = row.max == null ? p : Math.max(row.max, p); }
    rows.set(city, row);
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
};

export const sqftRange = (listings: HubListingLike[]): { min: number; max: number } | null => {
  const priced = listings.map(perSqft).filter((n): n is number => n != null);
  if (!priced.length) return null;
  return { min: Math.min(...priced), max: Math.max(...priced) };
};

export interface TypicalRange {
  /** Range shown in titles / meta descriptions (outliers dropped when ≥ 5 prices). */
  min: number;
  max: number;
  /** True min / max — what AggregateOffer carries. */
  rawMin: number;
  rawMax: number;
  /** How many per-sq-ft prices went in. */
  count: number;
}

/** Quartile by linear interpolation (the spreadsheet QUARTILE.INC rule) over a sorted array. */
const quantile = (sorted: number[], q: number): number => {
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};

/** Per-sq-ft price range with outliers removed by a Tukey fence (1.5 × IQR) once there are 5 prices; under 5 → raw min–max. */
export const typicalRangeOf = (prices: number[]): TypicalRange | null => {
  const s = prices.filter((n) => typeof n === "number" && n > 0).sort((a, b) => a - b);
  if (!s.length) return null;
  const rawMin = s[0], rawMax = s[s.length - 1];
  if (s.length < 5) return { min: rawMin, max: rawMax, rawMin, rawMax, count: s.length };
  const q1 = quantile(s, 0.25), q3 = quantile(s, 0.75), iqr = q3 - q1;
  const kept = s.filter((n) => n >= q1 - 1.5 * iqr && n <= q3 + 1.5 * iqr);
  return { min: kept[0], max: kept[kept.length - 1], rawMin, rawMax, count: s.length };
};

export const typicalSqftRange = (listings: HubListingLike[]): TypicalRange | null =>
  typicalRangeOf(listings.map(perSqft).filter((n): n is number => n != null));

export const formatSqftRange = (r: { min: number; max: number } | null): string | null =>
  !r ? null : r.min === r.max ? `Rs ${r.min.toLocaleString("en-US")}/sq ft` : `Rs ${r.min.toLocaleString("en-US")}–${r.max.toLocaleString("en-US")}/sq ft`;

export interface HubSection<L> { label: string; listings: L[] }

/**
 * Grade sections (Plain / B / Water Shade…): a listing lands in the first
 * section that owns one of its slug keys; the rest go to "Other" (omitted
 * when every listing was placed, and the whole result is one unlabeled
 * section when the profile defines none).
 */
export const groupBySection = <L extends { stoneName: string; altNames?: string[] | null }>(listings: L[], sections: StoneSectionDef[] | undefined): HubSection<L>[] => {
  if (!sections?.length) return [{ label: "", listings }];
  const out: HubSection<L>[] = sections.map((s) => ({ label: s.label, listings: [] }));
  const rest: L[] = [];
  for (const l of listings) {
    // stoneName first ("Ziarat White Grey" → White-Grey even when an altName says "Ziarat marble"), then altNames.
    const keys = listingSlugKeys(l);
    let idx = -1;
    for (const k of keys) { idx = sections.findIndex((s) => s.slugs.includes(k)); if (idx >= 0) break; }
    if (idx >= 0) out[idx].listings.push(l); else rest.push(l);
  }
  const placed = out.filter((s) => s.listings.length);
  if (rest.length) placed.push({ label: placed.length ? "Other" : "", listings: rest });
  return placed;
};

/** "ziarat-water-shade-marble" → "Ziarat Water Shade Marble" — for "Also known as" from alias slugs. */
export const humanizeSlug = (slug: string): string =>
  slug.split("-").filter(Boolean).map((w) => (["and", "of", "de"].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");

/**
 * Alternate names to print: the stoneNames of the hub's own listings that
 * differ from the profile name, then its humanized aliases; max 6, deduped
 * case-insensitively. Sellers' free-text altNames are NOT used — they carry
 * other stones' names ("Charcoal marble" on a grey slab) and local spellings.
 */
export const alsoKnownAs = (profile: StoneProfileLike, listings: { stoneName: string; altNames?: string[] | null }[], max = 6): string[] => {
  const self = profile.name.trim().toLowerCase();
  const seen = new Set<string>([self]);
  const out: string[] = [];
  const push = (n: string) => { const k = n.trim().toLowerCase(); if (!k || seen.has(k) || stoneSlug(n) === profile.slug) return; seen.add(k); out.push(n.trim()); };
  for (const l of listings) push(displayCase(l.stoneName));
  for (const a of profile.aliases) push(humanizeSlug(a));
  return out.slice(0, max);
};

/** Default FAQ when the admin has written none — built from live data, so every answer is true today. */
export const defaultFaq = (p: { name: string; category: string }, data: { range: { min: number; max: number } | null; cities: string[]; count: number }): StoneFaqDef[] => {
  const cat = p.category.replace(/_/g, " ");
  const faq: StoneFaqDef[] = [];
  faq.push({
    q: `What is the price of ${p.name} in Pakistan?`,
    a: data.range
      ? `Verified sellers on StoneMarket currently list ${p.name} at ${formatSqftRange(data.range)} (supply only, ex-factory). Rates move with stock and slab grade — the StoneMarket team reconfirms the exact rate with the seller before you pay anything.`
      : `${p.name} is currently listed on request — send a message and the StoneMarket team confirms today's seller rate, usually the same day.`,
  });
  if (data.cities.length)
    faq.push({ q: `Where can I buy ${p.name}?`, a: `${data.count} listing${data.count === 1 ? "" : "s"} from verified sellers in ${data.cities.join(", ")}, each filmed on video. StoneMarket arranges loading and transport to your site anywhere in Pakistan.` });
  faq.push({ q: `Is ${p.name} a marble or a granite?`, a: `${p.name} is sold as a ${cat} in the Pakistani market. Judge the veining, tone and finish on the listing videos before you inquire.` });
  faq.push({ q: `How do I order ${p.name} through StoneMarket?`, a: `Send a message from any listing. We confirm rate and availability with the seller, you pay a 50% advance held by StoneMarket, the balance on dispatch, and the buyer guarantee covers a slab that does not match the video and specs you agreed.` });
  return faq;
};

// ---------- titles + meta descriptions (hub and stone×city pages) ----------

const BRAND = "StoneMarket";
export const META_DESCRIPTION_MAX = 155;
/** Brand suffix kept up to 72 characters (the Islamabad Ziarat title is 72). */
const TITLE_MAX = 72;
/** Above this max ÷ min the range reads as noise in a title — "From Rs min" instead. */
export const TITLE_FROM_RATIO = 4;
const pk = (n: number) => n.toLocaleString("en-PK");
const rsRange = (min: number, max: number) => (min === max ? `Rs ${pk(min)}/sq ft` : `Rs ${pk(min)}–${pk(max)}/sq ft`);

/** "Islamabad" · "Islamabad & Rawalpindi" · "Islamabad, Rawalpindi & 3 more". */
export const cityList = (cities: string[]): string =>
  cities.length <= 1 ? cities[0] ?? "" : cities.length === 2 ? `${cities[0]} & ${cities[1]}` : `${cities[0]}, ${cities[1]} & ${cities.length - 2} more`;

/** Cut at a word boundary with "…" so the text fits `max`. */
export const clipAtWord = (text: string, max = META_DESCRIPTION_MAX): string => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1).replace(/[\s,;:·—-]+\S*$/, "").replace(/[\s,;:·—-]+$/, "");
  return `${cut}…`;
};

/** "<base> | StoneMarket", dropping the brand when the whole title would pass 72 characters. */
const withBrand = (base: string) => (`${base} | ${BRAND}`.length > TITLE_MAX ? base : `${base} | ${BRAND}`);

/** Title for /stone/<slug> (place = "Pakistan") and /stone/<slug>/<city> (place = the city). */
export const stoneMetaTitle = (name: string, place: string, range: TypicalRange | null, fallback: string): string => {
  if (!range) return fallback;
  const price = range.max > TITLE_FROM_RATIO * range.min ? `From Rs ${pk(range.min)}/sq ft` : rsRange(range.min, range.max);
  return withBrand(`${name} Price in ${place} — ${price}`);
};

/**
 * Meta description, ≤ 155 characters:
 * "<Stone> rates in <cities>: most slabs Rs lo–hi/sq ft, premium grades up to Rs X. N video listings from verified dealers."
 * "most slabs" only when the range was trimmed from ≥ 5 prices; the premium clause only when outliers were dropped.
 */
export const stoneMetaDescription = (name: string, cities: string[], total: number, range: TypicalRange | null, sellers = "verified sellers"): string => {
  const where = cities.length ? ` in ${cityList(cities)}` : "";
  const listings = `${total} video listing${total === 1 ? "" : "s"} from ${sellers}.`;
  if (!range) return clipAtWord(`${name} rates${where} from ${sellers}. ${total} video listing${total === 1 ? "" : "s"} — compare the real slabs on video.`);
  const premium = range.max < range.rawMax ? `, premium grades up to Rs ${pk(range.rawMax)}` : "";
  const lead = range.count >= 5 ? `most slabs ${rsRange(range.min, range.max)}` : rsRange(range.min, range.max);
  return clipAtWord(`${name} rates${where}: ${lead}${premium}. ${listings}`);
};

// ---------- merging two hubs ----------

export interface MergeableProfile {
  slug: string;
  aliases: string[];
  intro?: string | null;
  faq: StoneFaqDef[];
  featured: boolean;
  relatedSlugs: string[];
}

/**
 * What the WINNER becomes when `loser` is merged into it: the loser's slug
 * and every alias join the winner's aliases (so /stone/<loser>/… 301s to the
 * winner and its listings follow), the winner keeps its own intro / FAQ and
 * takes the loser's only where its own is empty, featured carries over, and a
 * "Buyers also compare" link to the loser is dropped. Throws on a self-merge
 * or when the alias limit would be passed.
 */
export const mergePlan = (loser: MergeableProfile, winner: MergeableProfile) => {
  if (loser.slug === winner.slug) throw new Error("A hub cannot be merged into itself");
  const aliases = [...new Set([...winner.aliases, loser.slug, ...loser.aliases])].filter((a) => a && a !== winner.slug);
  if (aliases.length > STONE_PROFILE_LIMITS.aliases) throw new Error(`Merging would give ${aliases.length} aliases (max ${STONE_PROFILE_LIMITS.aliases})`);
  return {
    aliases,
    intro: winner.intro?.trim() ? winner.intro : loser.intro?.trim() ? loser.intro : winner.intro ?? null,
    faq: winner.faq.length ? winner.faq : loser.faq,
    featured: winner.featured || loser.featured,
    relatedSlugs: winner.relatedSlugs.filter((r) => r !== loser.slug && r !== winner.slug),
  };
};

/** Another hub's related list after a merge: the loser's slug becomes the winner's (once, never the hub itself). */
export const rewriteRelated = (related: string[], loser: string, winner: string, self: string): string[] =>
  [...new Set(related.map((r) => (r === loser ? winner : r)))].filter((r) => r !== self);

// ---------- rate list (/rate-list) — grouping, typical ranges, monthly changes ----------

export interface RateListing extends HubListingLike { originType?: string | null }
export interface RateHub { slug: string; name: string; category: string; colour: string | null; listings: RateListing[] }

export interface ColourGroupDef { key: string; label: string; colours: readonly string[] }
/** Every STONE_COLOUR lands in exactly one row per category (tested); hubs with no colour sit out of these tables only. */
export const MARBLE_COLOUR_GROUPS: ColourGroupDef[] = [
  { key: "white", label: "White marble", colours: ["white"] },
  { key: "grey", label: "Grey marble", colours: ["grey"] },
  { key: "black", label: "Black marble", colours: ["black"] },
  { key: "beige", label: "Beige, cream & brown marble", colours: ["beige", "cream", "brown"] },
  { key: "green", label: "Green marble", colours: ["green"] },
  { key: "fancy", label: "Multicolour & fancy marble", colours: ["multi", "pink", "red", "gold", "yellow", "blue"] },
];
export const GRANITE_COLOUR_GROUPS: ColourGroupDef[] = [
  { key: "black", label: "Black granite", colours: ["black"] },
  { key: "white", label: "White granite", colours: ["white", "cream"] },
  { key: "grey", label: "Grey granite", colours: ["grey", "blue"] },
  { key: "warm", label: "Brown, red & gold granite", colours: ["brown", "red", "gold", "pink", "yellow"] },
  { key: "other", label: "Green & other granite", colours: ["green", "multi", "beige"] },
];

/** Stones named in the approved copy; shown only while their hub has stock (resolved to canonical slugs by the API). */
export const POPULAR_MARBLE_NAMES = ["Ziarat White", "Sunny White", "Sunny Grey", "Badal", "Silky Black", "Tavera", "Star Zebra", "Indian Green"];
export const POPULAR_GRANITE_NAMES = ["Black Granite", "Black Galaxy", "Paradiso", "Tropical Grey", "Chitral White"];

const isImported = (l: RateListing) => l.originType === "imported";
const prices = (ls: RateListing[]) => ls.map(perSqft).filter((n): n is number => n != null);
const typicalOf = (ls: RateListing[]) => typicalRangeOf(prices(ls));
const baseCityOf = (city: string) => { const b = city.split("(")[0].trim(); return b.charAt(0).toUpperCase() + b.slice(1).toLowerCase(); };

export interface RateStoneRef { slug: string; name: string }
export interface ColourRow { key: string; label: string; stones: RateStoneRef[]; range: TypicalRange | null; count: number }
export interface CityRow { city: string; range: TypicalRange | null; lowest: number | null; count: number }
export interface StoneRow { slug: string; name: string; range: TypicalRange | null; count: number }

/** Rows of a colour table: listings of hubs in the row's colours, top 3 hubs by listings as the "popular stones"; empty rows dropped. */
export const colourRows = (hubs: RateHub[], groups: ColourGroupDef[]): ColourRow[] =>
  groups
    .map((g) => {
      const mine = hubs.filter((h) => h.colour && g.colours.includes(h.colour) && h.listings.length);
      const ls = mine.flatMap((h) => h.listings);
      const stones = [...mine].sort((a, b) => b.listings.length - a.listings.length || a.name.localeCompare(b.name)).slice(0, 3).map((h) => ({ slug: h.slug, name: h.name }));
      return { key: g.key, label: g.label, stones, range: typicalOf(ls), count: ls.length };
    })
    .filter((r) => r.count > 0);

/** Per base city, only cities with ≥ `min` listings; sorted by listings. */
export const cityRows = (ls: RateListing[], min = 5): CityRow[] => {
  const by = new Map<string, RateListing[]>();
  for (const l of ls) { const c = baseCityOf(l.city); by.set(c, [...(by.get(c) ?? []), l]); }
  return [...by.entries()]
    .filter(([, v]) => v.length >= min)
    .map(([city, v]) => { const r = typicalOf(v); return { city, range: r, lowest: r ? r.rawMin : null, count: v.length }; })
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
};

const stoneRow = (h: RateHub, ls = h.listings): StoneRow => ({ slug: h.slug, name: h.name, range: typicalOf(ls), count: ls.length });

export interface RateSections {
  listings: number;
  cities: string[];
  marble: {
    local: TypicalRange | null;
    imported: TypicalRange | null;
    colours: ColourRow[];
    importedStones: StoneRow[];
    cities: CityRow[];
    white: TypicalRange | null;
    cheapest: { slug: string; name: string; rate: number } | null;
  };
  granite: {
    all: TypicalRange | null;
    local: { range: TypicalRange | null; count: number };
    imported: { range: TypicalRange | null; count: number };
    colours: ColourRow[];
    cities: CityRow[];
    black: TypicalRange | null;
  };
}

/** Everything the rate list's marble + granite sections need, from the hubs' live listings (one hub per listing). */
export const rateSections = (hubs: RateHub[]): RateSections => {
  const marbleHubs = hubs.filter((h) => h.category === "marble" && h.listings.length);
  const graniteHubs = hubs.filter((h) => h.category === "granite" && h.listings.length);
  const marbleLs = marbleHubs.flatMap((h) => h.listings);
  const graniteLs = graniteHubs.flatMap((h) => h.listings);
  const all = [...marbleLs, ...graniteLs];
  const cityCount = new Map<string, number>();
  for (const l of all) { const c = baseCityOf(l.city); cityCount.set(c, (cityCount.get(c) ?? 0) + 1); }
  // Cheapest marble: lowest typical minimum among hubs with ≥ 2 priced listings (one stray listing never "wins").
  const cheapest = marbleHubs
    .map((h) => ({ h, r: typicalOf(h.listings), n: prices(h.listings).length }))
    .filter((x) => x.r && x.n >= 2)
    .sort((a, b) => a.r!.min - b.r!.min || b.n - a.n)[0];
  const localMarbleHubs = marbleHubs.map((h) => ({ ...h, listings: h.listings.filter((l) => !isImported(l)) })).filter((h) => h.listings.length);
  const colourLs = (hs: RateHub[], colours: readonly string[]) => hs.filter((h) => h.colour && colours.includes(h.colour)).flatMap((h) => h.listings);
  return {
    listings: all.length,
    cities: [...cityCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c),
    marble: {
      local: typicalOf(marbleLs.filter((l) => !isImported(l))),
      imported: typicalOf(marbleLs.filter(isImported)),
      // Local only — imported marble has its own table (otherwise one imported stone stretches every colour's range).
      colours: colourRows(localMarbleHubs, MARBLE_COLOUR_GROUPS),
      importedStones: marbleHubs
        .map((h) => stoneRow(h, h.listings.filter(isImported)))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      cities: cityRows(marbleLs.filter((l) => !isImported(l))),
      white: typicalOf(colourLs(localMarbleHubs, ["white"])),
      cheapest: cheapest ? { slug: cheapest.h.slug, name: cheapest.h.name, rate: cheapest.r!.min } : null,
    },
    granite: {
      all: typicalOf(graniteLs),
      local: { range: typicalOf(graniteLs.filter((l) => !isImported(l))), count: graniteLs.filter((l) => !isImported(l)).length },
      imported: { range: typicalOf(graniteLs.filter(isImported)), count: graniteLs.filter(isImported).length },
      colours: colourRows(graniteHubs, GRANITE_COLOUR_GROUPS),
      cities: cityRows(graniteLs),
      black: typicalOf(colourLs(graniteHubs, ["black"])),
    },
  };
};

/** "Rs 90–460" (en-PK, no unit); a single value prints once. */
export const formatRs = (r: { min: number; max: number } | null): string | null =>
  !r ? null : r.min === r.max ? `Rs ${r.min.toLocaleString("en-PK")}` : `Rs ${r.min.toLocaleString("en-PK")}–${r.max.toLocaleString("en-PK")}`;

// Monthly snapshot (one row per priced hub) and what changed since the previous one.
export interface RateSnapshotRow { slug: string; name: string; category: string; min: number; max: number; count: number }
export const snapshotRows = (hubs: RateHub[]): RateSnapshotRow[] =>
  hubs.flatMap((h) => { const r = typicalOf(h.listings); return r ? [{ slug: h.slug, name: h.name, category: h.category, min: r.min, max: r.max, count: h.listings.length }] : []; });

export interface RateChange { slug: string; name: string; from: number; to: number; pct: number }
/**
 * Compare two snapshots by the midpoint of each stone's typical range: the
 * biggest rises and falls (≥ `minPct` %, top `limit` each way) and stones that
 * are priced now but were not in the previous snapshot.
 */
export const rateChanges = (prev: RateSnapshotRow[], now: RateSnapshotRow[], { minPct = 5, limit = 5 } = {}) => {
  const mid = (r: RateSnapshotRow) => (r.min + r.max) / 2;
  const before = new Map(prev.map((r) => [r.slug, r]));
  const moves: RateChange[] = [];
  const added: RateStoneRef[] = [];
  for (const r of now) {
    const p = before.get(r.slug);
    if (!p) { added.push({ slug: r.slug, name: r.name }); continue; }
    const from = Math.round(mid(p)), to = Math.round(mid(r));
    const pct = Math.round(((to - from) / from) * 100);
    if (Math.abs(pct) >= minPct) moves.push({ slug: r.slug, name: r.name, from, to, pct });
  }
  return {
    up: moves.filter((m) => m.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, limit),
    down: moves.filter((m) => m.pct < 0).sort((a, b) => a.pct - b.pct).slice(0, limit),
    added: added.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 10),
  };
};
