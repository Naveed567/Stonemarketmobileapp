/**
 * Machinery landing / category / city pages — the small decisions the feed
 * screens make. Pure — tested in browse.test.ts. Wording follows the buyer
 * site (apps/user-ui … /machinery/**).
 */
import { MACHINERY_CATEGORIES, MACHINERY_CATEGORY_LABELS, MACHINERY_CATEGORY_SUBHEADS, type MachineryCategory } from '@shared/machinery-schema';

import type { MachinerySitemap } from './types';

/** Last segment of a machine's page — the buyer site's own slug (`path`), else the bare id. */
export const machinerySlug = (m: { id: string; path?: string | null }): string => {
  const path = String(m.path ?? '');
  const slug = path.startsWith('/machinery/') ? path.slice('/machinery/'.length).replace(/\/+$/, '') : '';
  return slug && slug.endsWith(m.id) ? slug : m.id;
};

export interface MachineryCategoryTile {
  category: MachineryCategory;
  label: string;
  subhead: string;
  count: number;
}

/** The landing's category tiles — every category, with its live count (the site shows "0 listed" too). */
export const machineryCategoryTiles = (sitemap: Pick<MachinerySitemap, 'categories'> | null | undefined): MachineryCategoryTile[] => {
  const counts = new Map((sitemap?.categories ?? []).map((c) => [c.category, c.count]));
  return MACHINERY_CATEGORIES.map((category) => ({
    category,
    label: MACHINERY_CATEGORY_LABELS[category],
    subhead: MACHINERY_CATEGORY_SUBHEADS[category],
    count: counts.get(category) ?? 0,
  }));
};

/** Cities with at least one live machine of a category (the "… by city" links and the city page's guard). */
export const machineryCities = (sitemap: Pick<MachinerySitemap, 'combos'> | null | undefined, category: MachineryCategory): string[] =>
  (sitemap?.combos ?? []).filter((c) => c.category === category && c.count > 0 && !!c.city?.trim()).map((c) => c.city);

/** The line above the grid: "Latest machines" · "3 matching machines" · "1 machine". */
export const machineryCountText = (total: number, filtered: boolean, scoped: boolean): string =>
  !filtered && !scoped ? 'Latest machines' : `${total.toLocaleString('en-US')} ${filtered ? 'matching ' : ''}machine${total === 1 ? '' : 's'}`;

export const MACHINERY_HOW_IT_WORKS: readonly string[] = [
  'Watch the machine running on video, check hours, year and cut width.',
  'Send a message — StoneMarket confirms it is still available.',
  'StoneMarket arranges your visit to see the machine; price, pickup and payment are agreed through StoneMarket.',
];
