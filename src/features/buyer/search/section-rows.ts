/**
 * Section search results → rows. PURE (tested): labels and prices come from
 * the shared schemas; a row never carries who the seller is.
 */
import { BLOCK_GRADE_LABELS, formatBlockPrice } from '@shared/blocks-schema';
import { MACHINERY_CATEGORY_LABELS, formatMachineryPrice, machineTypeLabel } from '@shared/machinery-schema';
import { countryName } from '@shared/seller-schema';
import { SUPPLY_CATEGORY_LABELS, SUPPLY_STOCK_LABELS, madeInLabel } from '@shared/supplies-schema';

import type { BlockHit, MachineryHit, SectionRow, SupplyHit } from './types';

/** "/machinery/breton-saw-lahore-<id>" → "breton-saw-lahore-<id>" (the item's public slug). */
export const slugOfPath = (path: string | null | undefined, fallbackId: string): string => {
  const last = String(path ?? '')
    .split('?')[0]!
    .split('/')
    .filter(Boolean)
    .pop();
  return last && last !== 'machinery' && last !== 'blocks' && last !== 'supplies' ? last : fallbackId;
};

const join = (parts: readonly (string | number | null | undefined | false)[]): string => parts.filter((p) => p !== null && p !== undefined && p !== false && p !== '').join(' · ');
const label = (map: Record<string, string>, key: string | null | undefined): string | null => (key ? (map[key] ?? null) : null);
const country = (code: string | null | undefined): string => (code ? (/^[A-Za-z]{2}$/.test(code) ? countryName(code.toUpperCase()) : code) : '');

export const machineryRow = (m: MachineryHit, routeOf: (slug: string) => string): SectionRow => ({
  id: m.id,
  title: m.title,
  price: formatMachineryPrice(m.priceAmount, m.currency),
  priceOnRequest: !m.priceAmount,
  facts: join([m.condition === 'used' ? 'Used' : 'New', m.year, machineTypeLabel(m.machineType) ?? label(MACHINERY_CATEGORY_LABELS, m.category), join([m.make, m.model]).replace(' · ', ' ')]),
  place: m.location,
  coverUrl: m.coverUrl,
  route: routeOf(slugOfPath(m.path, m.id)),
});

export const blockRow = (b: BlockHit, routeOf: (slug: string) => string): SectionRow => ({
  id: b.id,
  title: b.title || b.stoneName,
  price: formatBlockPrice(b.priceAmount, b.priceBasis, b.terms, b.port, b.currency),
  priceOnRequest: !b.priceAmount,
  facts: join([label(BLOCK_GRADE_LABELS, b.grade), b.blocksAvailable > 0 ? `${b.blocksAvailable} block${b.blocksAvailable === 1 ? '' : 's'}` : null]),
  // Country of origin is always shown for blocks; a Pakistani lot also says where it sits.
  place: join([b.location, country(b.originCountry)]),
  coverUrl: b.coverUrl,
  route: routeOf(slugOfPath(b.path, b.id)),
});

export const supplyRow = (s: SupplyHit, routeOf: (slug: string) => string): SectionRow => ({
  id: s.id,
  title: s.title,
  price: s.priceLabel || 'Price on request',
  priceOnRequest: !!s.priceOnRequest,
  // Brand, model and "Made in" are shown for supplies.
  facts: join([join([s.brand, s.model]).replace(' · ', ' ') || label(SUPPLY_CATEGORY_LABELS, s.category), madeInLabel(s.madeIn, countryName), label(SUPPLY_STOCK_LABELS, s.stockStatus)]),
  place: s.city || country(s.sellerCountry),
  coverUrl: s.coverUrl,
  route: routeOf(slugOfPath(s.path, s.id)),
});
