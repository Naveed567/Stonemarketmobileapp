/**
 * Rate list (/rate-list) — the shaping the buyer site does in
 * rate-list/page.tsx, as pure functions: the 8 FAQ answers with live numbers,
 * the jump chips, "This month's changes", and what a material page borrows
 * from the same payload (colour links, popular stones). Tested in rate-list.test.ts.
 */
import { STONE_COLOURS, STONE_COLOUR_LABELS, type StoneColour } from '@shared/stone-schema';
import { RATE_LIST_QUESTIONS } from '@shared/user-ui-constants/faqs';

import { formatRs, groupDigits, type PriceRange } from './prices';
import type { RateList, RateListChanges, RateListStone } from './types';

export const perSqft = (r: PriceRange | null | undefined): string | null => {
  const text = formatRs(r);
  return text ? `${text} per sq ft` : null;
};

/** The 8 questions (owned by the site's constants/faqs.ts) with this month's numbers in the answers. */
export const rateFaq = (data: Pick<RateList, 'sections'> | null | undefined, date: string | null): { q: string; a: string }[] => {
  const s = data?.sections;
  const L = perSqft(s?.marble.local);
  const I = perSqft(s?.marble.imported);
  const G = perSqft(s?.granite.all);
  const W = perSqft(s?.marble.white);
  const B = perSqft(s?.granite.black);
  const cheapest = s?.marble.cheapest;
  const answers = [
    `${L ? `This month local marble costs about ${L}` : 'Local marble is priced per square foot'}${I ? ` and imported marble about ${I}` : ''}, depending on stone, grade, size and finish. The tables above show today's rate for every stone.`,
    `${G ? `Granite costs about ${G} this month` : 'Granite is priced per square foot'}; local granites are usually cheaper than imported ones. See granite prices by colour and city above.`,
    `Local grey marbles such as Sunny Grey, Badal and Ziarat Grey are usually the most affordable.${cheapest ? ` This month the lowest typical rate is ${cheapest.name} at Rs ${groupDigits(cheapest.rate)} per sq ft.` : ''}`,
    `White marbles such as Ziarat White and Sunny White typically cost ${W ?? 'a range of rates per sq ft'}; supreme grades and large slabs cost more.`,
    `Black granite typically costs ${B ?? 'a range of rates per sq ft'} this month; imported black granites such as Black Galaxy are at the higher end.`,
    'Usually yes for comparable stones: granite is harder to quarry and cut. Local marble is generally the cheapest option for large floors, and granite is worth it for kitchens and outdoor steps.',
    "No. They're supply-only seller rates from the factory. Fixing, polishing and delivery are quoted separately, and every rate is reconfirmed with the seller before you pay.",
    `Continuously from live listings, with a monthly snapshot on the 1st to show what changed.${date ? ` This page was last updated on ${date}.` : ''}`,
  ];
  return RATE_LIST_QUESTIONS.map((q, i) => ({ q, a: answers[i] ?? '' }));
};

/** The changes block only when something actually changed (hidden in the first month). */
export const shownChanges = (changes: RateListChanges | null | undefined): RateListChanges | null =>
  changes && (changes.up.length || changes.down.length || changes.added.length) ? changes : null;

export type RateSectionId = 'marble-price' | 'granite-price' | 'marble-vs-granite' | 'price-factors' | 'cost' | 'changes' | 'all-stones' | 'faq';

/** The jump chips, in page order (the site's contents list). */
export const rateContents = (data: Pick<RateList, 'sections' | 'categories'> | null | undefined): { id: RateSectionId; label: string }[] => {
  const has = !!data?.sections;
  return [
    ...(has ? ([{ id: 'marble-price', label: 'Marble price' }, { id: 'granite-price', label: 'Granite price' }] as const) : []),
    { id: 'marble-vs-granite', label: 'Marble vs granite' },
    { id: 'price-factors', label: 'What affects the price' },
    { id: 'cost', label: 'Calculate your cost' },
    ...(shownChanges(data?.sections?.changes) ? ([{ id: 'changes', label: "This month's changes" }] as const) : []),
    ...(data?.categories?.length ? ([{ id: 'all-stones', label: 'Every stone A–Z' }] as const) : []),
    { id: 'faq', label: 'FAQ' },
  ];
};

/** The marble-vs-granite comparison rows (approved copy; the first row carries live numbers). */
export const marbleVsGranite = (data: Pick<RateList, 'sections'> | null | undefined): [aspect: string, marble: string, granite: string][] => {
  const L = formatRs(data?.sections?.marble.local);
  const G = formatRs(data?.sections?.granite.all);
  return [
    ['Typical rate', L ? `${L} per sq ft (local)` : 'Per sq ft, see above', G ? `${G} per sq ft` : 'Per sq ft, see above'],
    ['Hardness', 'Softer, about 3–4 on the Mohs scale', 'Harder, about 6–7'],
    ['Best for', 'Floors, walls, stairs, vanities', 'Kitchen counters, outdoor steps, busy floors'],
    ['Look', 'Soft veining, bright whites and greys', 'Speckled or flecked, deep blacks'],
    ['Care', 'Seal; avoid acidic cleaners', 'Low maintenance'],
  ];
};

/** "sintered_stone" → "Sintered stone". */
export const categoryCap = (category: string): string => {
  const text = category.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export interface MaterialExtras {
  /** Colours that have at least one stone with stock, in the palette's order. */
  colours: { colour: StoneColour; label: string; stones: number }[];
  /** The most listed stones of the material. */
  popular: RateListStone[];
}

/** What a material page (/categories/marble) adds from the rate-list payload: colour hubs and popular stone hubs — only ones with live stock. */
export const materialExtras = (data: Pick<RateList, 'categories'> | null | undefined, category: string, maxPopular = 8): MaterialExtras => {
  const stones = data?.categories?.find((c) => c.category === category)?.stones ?? [];
  const byColour = new Map<string, number>();
  for (const st of stones) if (st.colour && st.count > 0) byColour.set(st.colour, (byColour.get(st.colour) ?? 0) + 1);
  return {
    colours: STONE_COLOURS.filter((c) => byColour.has(c)).map((c) => ({ colour: c, label: STONE_COLOUR_LABELS[c], stones: byColour.get(c) as number })),
    popular: [...stones]
      .filter((st) => st.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, maxPopular),
  };
};

/** Catalogue material slug ("sintered-stone") → the stone category key the API uses ("sintered_stone"). */
export const categoryKeyOf = (slugOrKey: string | null | undefined): string =>
  String(slugOrKey ?? '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_');
