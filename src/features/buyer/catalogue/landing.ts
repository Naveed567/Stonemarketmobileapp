/**
 * Category-in-city landings (the site's /marble-in-lahore → the app's
 * /landing/marble-in-lahore). Port of the pure parts of the site's
 * utils/seo.ts and [slug]/page.tsx. Pure; tested in landing.test.ts.
 */
import { OUTSIDE_SQFT_RANGE_TYPES, STONE_CATEGORIES } from '@shared/listing-schema';

import { rangeLabel } from './prices';

/** "Dera Ismail Khan" → "dera-ismail-khan". */
export const citySlugOf = (city: string): string => city.trim().toLowerCase().replace(/\s+/g, '-');

/** "marble" + "Rawalpindi" → "marble-in-rawalpindi". */
export const landingSlug = (category: string, city: string): string => `${category}-in-${citySlugOf(city)}`;

/** Heading word for a category — manufactured tiles read better with "tiles". */
export const categoryDisplay = (category: string): string => {
  const base = category.replace(/_/g, ' ');
  const cased = base.charAt(0).toUpperCase() + base.slice(1);
  return category === 'ceramic' || category === 'porcelain' ? `${cased} tiles` : cased;
};

/** "marble-in-rawalpindi" → { category, citySlug }; null for anything that is not a known stone category in that shape. */
export const parseLandingSlug = (slug: string | null | undefined): { category: string; citySlug: string } | null => {
  const m = /^([a-z_]+)-in-([a-z0-9-]+)$/.exec(String(slug ?? ''));
  if (!m) return null;
  const category = m[1]!;
  const citySlug = m[2]!;
  if (!(STONE_CATEGORIES as readonly string[]).includes(category)) return null;
  return { category, citySlug };
};

/** "rawalpindi" → "Rawalpindi" (one of the cities that have listings), else null. */
export const cityFromSlug = (citySlug: string, knownCities: readonly string[]): string | null => knownCities.find((c) => citySlugOf(c) === citySlug) ?? null;

/** "dera-ismail-khan" → "Dera Ismail Khan" — the heading while the city list is still loading. */
export const cityGuess = (citySlug: string): string =>
  citySlug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

interface PricedListing {
  priceType: string;
  priceUnit: string | null;
  priceAmount: number | null;
  productType?: string | null;
}

/**
 * "Rs 650–1,200/sq ft" over the per-sq-ft priced listings of the page (the one
 * unit buyers compare). Needs two prices; pavers, kerbs, headstones … never
 * count (OUTSIDE_SQFT_RANGE_TYPES) — exactly the site's rule.
 */
export const landingPriceRange = (listings: readonly PricedListing[]): string | null => {
  const priced = listings
    .filter((l) => l.priceType !== 'on_request' && l.priceUnit === 'per_sqft' && !(OUTSIDE_SQFT_RANGE_TYPES as readonly string[]).includes(l.productType ?? ''))
    .map((l) => l.priceAmount)
    .filter((n): n is number => typeof n === 'number' && n > 0);
  if (priced.length < 2) return null;
  return rangeLabel({ min: Math.min(...priced), max: Math.max(...priced) });
};

export interface Combo {
  category: string;
  city: string;
  count?: number;
}

/** Sibling landings that have stock (`combos` of GET /api/listings/sitemap): same category elsewhere, other stone here. Six each, as on the site. */
export const landingSiblings = (combos: readonly Combo[], category: string, city: string, max = 6): { otherCities: string[]; otherCategories: string[] } => ({
  otherCities: combos
    .filter((c) => c.category === category && c.city !== city)
    .map((c) => c.city)
    .slice(0, max),
  otherCategories: combos
    .filter((c) => c.city === city && c.category !== category)
    .map((c) => c.category)
    .slice(0, max),
});

/** The stones most listed on the page — links to their hubs (name → how many of the loaded listings). */
export const topStones = (listings: readonly { stoneName: string; hubName?: string }[], max = 8): { name: string; count: number }[] => {
  const by = new Map<string, { name: string; count: number }>();
  for (const l of listings) {
    const name = (l.hubName || l.stoneName || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const row = by.get(key) ?? { name, count: 0 };
    row.count += 1;
    by.set(key, row);
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, max);
};
