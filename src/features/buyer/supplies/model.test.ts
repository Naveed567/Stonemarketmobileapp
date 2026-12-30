import { SUPPLY_CATEGORY_SINGULAR, SUPPLY_CATEGORY_SLUGS, SUPPLY_GROUPS, SUPPLY_GROUP_SLUGS, formatSupplyPrice, publicSupplyPath } from '@shared/supplies-schema';

import {
  categoryCount,
  clearedSupplyFilters,
  groupCount,
  hasSupplyFilters,
  hubGroup,
  hubLabel,
  hubSiblings,
  hubSlug,
  initialQuantityText,
  parseSupplyFilters,
  parseSupplySlug,
  quantityFromText,
  quantityHint,
  quantityLabel,
  quantityWantedText,
  supplyBrandLine,
  supplyCountText,
  supplyFeedQuery,
  supplyFilterChips,
  supplyFilterCount,
  supplyGroupTiles,
  supplyInquiryPayload,
  supplyInquiryProblems,
  supplyInquiryStatusMeta,
  supplyPlaceLabel,
  supplyPrice,
  supplyPriceOnRequest,
  supplyShareText,
  supplySlug,
  supplySpecs,
  supplyThreadClosed,
  toSupplyThreadMessages,
  withoutSupplyFilter,
} from './model';
import type { PublicSupply } from './types';

const ID = '6b07a1c2d3e4f5a6b7c8d9e0';

const item = (over: Partial<PublicSupply> = {}): PublicSupply => ({
  id: ID,
  refNumber: 'SP-1042',
  title: 'Diamond blade 350 mm',
  category: 'blades_discs',
  brand: 'Bosch',
  model: 'X350',
  madeIn: 'DE',
  description: null,
  specs: [
    { key: 'Diameter', value: '350 mm' },
    { key: 'Brand', value: 'duplicate of a fixed row' },
    { key: ' ', value: 'no label' },
  ],
  priceAmount: 4500,
  currency: 'PKR',
  priceUnit: 'per_piece',
  priceOnRequest: false,
  priceLabel: 'Rs 4,500 / piece',
  moq: 10,
  moqLabel: 'Min. order 10 pieces',
  stockStatus: 'in_stock',
  city: 'Lahore',
  sellerCountry: 'PK',
  status: 'active',
  createdAt: '2026-01-02T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
  coverUrl: null,
  path: `/supplies/diamond-blade-350-mm-lahore-${ID}`,
  media: [],
  seller: { label: 'Verified seller — Lahore' },
  ...over,
});

describe('parseSupplySlug', () => {
  it('reads a group, a category and an item', () => {
    expect(parseSupplySlug(SUPPLY_GROUP_SLUGS.tools_abrasives)).toEqual({ kind: 'hub', hub: { group: 'tools_abrasives' }, slug: 'tools-abrasives' });
    expect(parseSupplySlug(SUPPLY_CATEGORY_SLUGS.blades_discs)).toEqual({ kind: 'hub', hub: { category: 'blades_discs' }, slug: SUPPLY_CATEGORY_SLUGS.blades_discs });
    expect(parseSupplySlug(`diamond-blade-lahore-${ID}`)).toEqual({ kind: 'detail', id: ID });
    expect(parseSupplySlug([ID])).toEqual({ kind: 'detail', id: ID });
  });
  it('rejects anything else', () => {
    expect(parseSupplySlug('nothing-like-this')).toEqual({ kind: 'unknown' });
    expect(parseSupplySlug(undefined)).toEqual({ kind: 'unknown' });
  });
  it('names a hub', () => {
    expect(hubLabel({ group: 'tools_abrasives' })).toBe('Tools & abrasives');
    expect(hubSlug({ category: 'blades_discs' })).toBe(SUPPLY_CATEGORY_SLUGS.blades_discs);
    expect(hubGroup({ category: 'adhesives_epoxy' })).toBe('adhesives_chemicals');
    expect(hubGroup({ group: 'installation_accessories' })).toBe('installation_accessories');
  });
});

describe('supplySlug', () => {
  it('equals the buyer site path and resolves back to the item', () => {
    const s = item();
    expect(`/supplies/${supplySlug(s)}`).toBe(publicSupplyPath(s));
    expect(parseSupplySlug(supplySlug(s))).toEqual({ kind: 'detail', id: ID });
  });
  it('builds the path when the API sent none', () => {
    expect(supplySlug({ id: ID, title: 'Epoxy glue', city: null, sellerCountry: 'CN' })).toBe(`epoxy-glue-cn-${ID}`);
    expect(supplySlug({ id: ID, title: 'Epoxy glue', city: 'Lahore', path: '/elsewhere/x' })).toBe(`epoxy-glue-lahore-${ID}`);
  });
});

describe('facets', () => {
  const sitemap = {
    groups: [{ group: 'tools_abrasives' as const, count: 5 }],
    categories: [
      { category: 'blades_discs' as const, count: 3 },
      { category: 'segments' as const, count: 2 },
      { category: 'cleaners' as const, count: 0 },
    ],
  };
  it('counts', () => {
    expect(groupCount(sitemap, 'tools_abrasives')).toBe(5);
    expect(groupCount(null, 'tools_abrasives')).toBe(0);
    expect(categoryCount(sitemap, 'segments')).toBe(2);
    expect(categoryCount(undefined, 'segments')).toBe(0);
  });
  it('builds the group tiles with live categories only', () => {
    const tiles = supplyGroupTiles(sitemap);
    expect(tiles.map((t) => t.group)).toEqual([...SUPPLY_GROUPS]);
    expect(tiles[0]).toMatchObject({ label: 'Tools & abrasives', slug: 'tools-abrasives', count: 5 });
    expect(tiles[0]!.categories.map((c) => c.category)).toEqual(['blades_discs', 'segments']);
    expect(tiles[1]!.categories).toEqual([]);
  });
  it('lists a hub page siblings', () => {
    expect(hubSiblings(sitemap, { category: 'segments' }).map((c) => [c.category, c.active])).toEqual([
      ['blades_discs', false],
      ['segments', true],
    ]);
    expect(hubSiblings(sitemap, { group: 'tools_abrasives' }).every((c) => !c.active)).toBe(true);
  });
});

describe('filters', () => {
  it('parses the site query string and drops unknown values', () => {
    expect(
      parseSupplyFilters({ q: ' 350 mm blade ', brand: 'Bosch', city: 'Lahore', country: 'it', stock: 'in_stock', sort: 'price_asc', category: SUPPLY_CATEGORY_SLUGS.blades_discs, group: 'tools-abrasives' }),
    ).toEqual({ q: '350 mm blade', brand: 'Bosch', city: 'Lahore', country: 'IT', stock: 'in_stock', sort: 'price_asc', category: 'blades_discs' });
    expect(parseSupplyFilters({ city: 'all', country: 'Italy', stock: 'gone', sort: 'best', category: 'nope', group: 'tools_abrasives' })).toEqual({ group: 'tools_abrasives' });
    expect(parseSupplyFilters({ q: ['a', 'b'] })).toEqual({ q: 'a' });
    expect(parseSupplyFilters({})).toEqual({});
  });
  it('builds the feed query; the path decides the hub', () => {
    expect(supplyFeedQuery({ q: ' pad ', brand: 'Bosch', stock: 'on_order', sort: 'newest', category: 'cleaners' })).toEqual({ category: 'cleaners', brand: 'Bosch', stock: 'on_order', q: 'pad', sort: 'newest' });
    expect(supplyFeedQuery({ category: 'cleaners', city: 'Lahore' }, { group: 'tools_abrasives' })).toEqual({ group: 'tools_abrasives', city: 'Lahore' });
    expect(supplyFeedQuery({ group: 'tools_abrasives' }, { category: 'segments' })).toEqual({ category: 'segments' });
    expect(supplyFeedQuery({ group: 'adhesives_chemicals', country: 'CN' })).toEqual({ group: 'adhesives_chemicals', country: 'CN' });
    expect(supplyFeedQuery({})).toEqual({});
  });
  it('counts, labels and removes the chosen filters', () => {
    const f = { q: 'pad', brand: 'Bosch', country: 'IT', sort: 'price_desc' as const, category: 'cleaners' as const };
    expect(supplyFilterCount(f)).toBe(4);
    expect(hasSupplyFilters({ category: 'cleaners' })).toBe(false);
    expect(supplyFilterChips(f)).toEqual([
      { key: 'brand', label: 'Bosch' },
      { key: 'country', label: 'Italy' },
      { key: 'sort', label: 'Price: high to low' },
    ]);
    expect(withoutSupplyFilter(f, 'brand')).toEqual({ q: 'pad', country: 'IT', sort: 'price_desc', category: 'cleaners' });
    expect(clearedSupplyFilters(f)).toEqual({ category: 'cleaners' });
    expect(clearedSupplyFilters({ q: 'x' })).toEqual({});
  });
  it('words the count line', () => {
    expect(supplyCountText(8, false, false)).toBe('Latest supplies');
    expect(supplyCountText(1, true, false)).toBe('1 matching item');
    expect(supplyCountText(1500, false, true)).toBe('1,500 items');
  });
});

describe('card and detail text', () => {
  it('prices through the shared formatter, never converted', () => {
    expect(supplyPrice(item())).toBe('Rs 4,500 / piece');
    expect(supplyPrice(item())).toBe(formatSupplyPrice(item()));
    expect(supplyPrice(item({ priceAmount: 950, priceUnit: 'per_box' }))).toBe('Rs 950 / box');
    expect(supplyPrice(item({ priceAmount: null, priceOnRequest: true }))).toBe('Price on inquiry');
    expect(supplyPriceOnRequest(item())).toBe(false);
    expect(supplyPriceOnRequest(item({ priceAmount: null }))).toBe(true);
    expect(supplyPriceOnRequest(item({ priceOnRequest: true }))).toBe(true);
  });
  it('shows brand, model and where it is made — and only a place for the seller', () => {
    expect(supplyBrandLine(item())).toBe('Bosch X350 · Made in Germany');
    expect(supplyBrandLine(item({ brand: null, model: null }))).toBe('Made in Germany');
    expect(supplyBrandLine(item({ brand: null, model: null, madeIn: null }))).toBe('');
    expect(supplyPlaceLabel(item())).toBe('Lahore');
    expect(supplyPlaceLabel(item({ city: null, sellerCountry: 'CN' }))).toBe('China');
  });
  it('builds the spec sheet in the site order without repeated or blank labels', () => {
    expect(supplySpecs(item())).toEqual([
      ['Type', SUPPLY_CATEGORY_SINGULAR.blades_discs],
      ['Brand', 'Bosch'],
      ['Model', 'X350'],
      ['Made in', 'Germany'],
      ['Condition', 'New'],
      ['Diameter', '350 mm'],
      ['Price', 'Rs 4,500 / piece'],
      ['Minimum order', 'Min. order 10 pieces'],
      ['Stock', 'In stock'],
      ['Ref', 'SP-1042'],
    ]);
  });
  it('shares the buyer site page', () => {
    expect(supplyShareText(item(), 'https://example.test/supplies/x')).toBe('Diamond blade 350 mm — Rs 4,500 / piece\nhttps://example.test/supplies/x?utm_source=app_share');
  });
});

describe('inquiry', () => {
  it('reads the quantity box', () => {
    expect(quantityFromText('12')).toBe(12);
    expect(quantityFromText('1,200')).toBe(1200);
    expect(quantityFromText('')).toBeNull();
    expect(quantityFromText('0')).toBeNull();
    expect(quantityFromText('1000001')).toBeNull();
    expect(initialQuantityText(10)).toBe('10');
    expect(initialQuantityText(null)).toBe('');
    expect(quantityLabel('per_litre')).toBe('Quantity (litres)');
    expect(quantityHint(10, 'per_piece')).toBe('Min. order 10 pieces');
    expect(quantityHint(1, 'per_box')).toBe('Min. order 1 box');
    expect(quantityHint(null, 'per_box')).toBe('Optional');
    expect(quantityWantedText(20, 'per_piece')).toBe('20 pieces wanted');
    expect(quantityWantedText(null, 'per_piece')).toBeNull();
  });
  it('validates the form', () => {
    expect(supplyInquiryProblems({ message: ' ', quantity: '' })).toEqual({ message: 'Write a short message first' });
    expect(supplyInquiryProblems({ message: 'x'.repeat(2001), quantity: '' })).toEqual({ message: 'That message is too long' });
    expect(supplyInquiryProblems({ message: 'In stock?', quantity: '0' })).toEqual({ quantity: 'Enter a quantity from 1 to 1,000,000' });
    expect(supplyInquiryProblems({ message: 'In stock?', quantity: '25' })).toEqual({});
  });
  it('builds the body: guest fields only when signed out, never the honeypot', () => {
    const guest = { name: ' Ali Khan ', phone: '0300 1234567', city: 'Lahore' };
    const signedOut = supplyInquiryPayload(ID, { message: ' In stock? ', quantity: '25' }, false, guest);
    expect(signedOut).toEqual({ listingId: ID, message: 'In stock?', quantity: 25, name: 'Ali Khan', phone: '03001234567', city: 'Lahore' });
    expect(signedOut).not.toHaveProperty('website');
    expect(supplyInquiryPayload(ID, { message: 'In stock?', quantity: '' }, true, guest)).toEqual({ listingId: ID, message: 'In stock?' });
  });
});

describe('thread', () => {
  it('words the status like the site and closes at won / lost', () => {
    expect(supplyInquiryStatusMeta('new').label).toBe('Received');
    expect(supplyInquiryStatusMeta('contacted').label).toBe('Advisor contacted you');
    expect(supplyInquiryStatusMeta('quoted').label).toBe('Quote sent');
    expect(supplyInquiryStatusMeta('won').label).toBe('Completed');
    expect(supplyInquiryStatusMeta('lost').label).toBe('Closed');
    expect(supplyInquiryStatusMeta(null).label).toBe('Received');
    expect(['new', 'contacted', 'quoted'].map(supplyThreadClosed)).toEqual([false, false, false]);
    expect(['won', 'lost', 'closed'].map(supplyThreadClosed)).toEqual([true, true, true]);
  });
  it('maps messages without ever naming the seller', () => {
    const at = '2026-01-02T10:00:00.000Z';
    expect(
      toSupplyThreadMessages([
        { id: '1', sender: 'buyer', body: 'Hello', createdAt: at },
        { id: '2', sender: 'admin', body: 'Salam', createdAt: at },
        { id: '3', sender: 'seller', body: '', preview: '📷 Photo', createdAt: at },
        { id: '4', sender: 'admin', body: ' ', createdAt: at },
      ]),
    ).toEqual([
      { id: '1', body: 'Hello', mine: true, author: undefined, createdAt: at },
      { id: '2', body: 'Salam', mine: false, author: 'StoneMarket', createdAt: at },
      { id: '3', body: '📷 Photo', mine: false, author: 'Seller', createdAt: at },
      { id: '4', body: 'Attachment', mine: false, author: 'StoneMarket', createdAt: at },
    ]);
    expect(toSupplyThreadMessages(null)).toEqual([]);
  });
});
