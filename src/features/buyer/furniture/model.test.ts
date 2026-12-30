import { FURNITURE_CATEGORIES, FURNITURE_CATEGORY_SLUGS, FURNITURE_LIMITS, publicFurniturePath } from '@shared/furniture-schema';

import {
  CLOSED_NOTE,
  EMPTY_FURNITURE_FILTERS,
  becameOrder,
  categoryTiles,
  citiesOfCategory,
  cityFromSlug,
  clampPieces,
  feedQueryOf,
  filtersFromParams,
  furnitureCitySlug,
  furniturePrice,
  furnitureSpecs,
  hasFurnitureFilters,
  inquiryPayload,
  inquiryProblems,
  inquiryStatusMeta,
  isPriceOnRequest,
  maxPieces,
  normalizePriceRange,
  parseFurnitureSlug,
  pieceSlug,
  piecesCountText,
  piecesHint,
  priceChipLabel,
  priceFromText,
  shareMessage,
  stockLine,
  stoneLine,
  threadClosed,
  toListingMedia,
  toThreadMessages,
} from './model';
import type { PublicFurniture } from './types';

const ID = '6adbbbff8136f69533b87dd5';
const piece: PublicFurniture = {
  id: ID,
  refNumber: 'FD-1004',
  title: 'Side Table',
  category: 'side_table',
  stoneUsed: 'Green Hill',
  description: null,
  lengthCm: 60,
  widthCm: 40,
  heightCm: null,
  weightKg: 35,
  finish: 'polished',
  colour: 'Green',
  priceType: 'fixed',
  priceAmount: 45000,
  quantity: 2,
  madeToOrder: false,
  leadTimeDays: null,
  isSample: false,
  originType: 'imported',
  city: 'Islamabad (G-9)',
  status: 'active',
  createdAt: '2026-10-23T19:56:47.717Z',
  updatedAt: '2026-10-23T20:42:06.837Z',
  coverUrl: null,
  path: `/furniture/side-table-islamabad-${ID}`,
  media: [],
  seller: { label: 'Verified seller — Islamabad' },
};

describe('parseFurnitureSlug', () => {
  it('reads every category slug as a category', () => {
    for (const category of FURNITURE_CATEGORIES) expect(parseFurnitureSlug(FURNITURE_CATEGORY_SLUGS[category])).toEqual({ kind: 'category', category, slug: FURNITURE_CATEGORY_SLUGS[category] });
  });
  it('reads "<title>-<city>-<id>" and a bare id as a piece', () => {
    expect(parseFurnitureSlug(`side-table-islamabad-${ID}`)).toEqual({ kind: 'detail', id: ID });
    expect(parseFurnitureSlug(ID)).toEqual({ kind: 'detail', id: ID });
    expect(parseFurnitureSlug([`x-${ID}`])).toEqual({ kind: 'detail', id: ID });
  });
  it('refuses anything else', () => {
    expect(parseFurnitureSlug('not-a-category')).toEqual({ kind: 'unknown' });
    expect(parseFurnitureSlug(undefined)).toEqual({ kind: 'unknown' });
    expect(parseFurnitureSlug('table-6adbbbff')).toEqual({ kind: 'unknown' });
  });
  it('builds the same slug as the buyer site', () => {
    expect(`/furniture/${pieceSlug(piece)}`).toBe(publicFurniturePath(piece));
    expect(parseFurnitureSlug(pieceSlug(piece))).toEqual({ kind: 'detail', id: ID });
  });
});

describe('cities', () => {
  const sitemap = { combos: [{ category: 'side_table', city: 'Rawalpindi', count: 2 }, { category: 'side_table', city: 'Dera Ghazi Khan', count: 1 }, { category: 'vase', city: 'Lahore', count: 1 }] };
  it('lists the cities of one category and resolves a city slug against them', () => {
    const cities = citiesOfCategory(sitemap, 'side_table');
    expect(cities).toEqual(['Rawalpindi', 'Dera Ghazi Khan']);
    expect(furnitureCitySlug('Dera Ghazi Khan')).toBe('dera-ghazi-khan');
    expect(cityFromSlug('dera-ghazi-khan', cities)).toBe('Dera Ghazi Khan');
    expect(cityFromSlug('lahore', cities)).toBeNull();
    expect(cityFromSlug(undefined, cities)).toBeNull();
    expect(citiesOfCategory(null, 'vase')).toEqual([]);
  });
  it('shows categories with stock, or the first eight when nothing is live', () => {
    expect(categoryTiles({ categories: [{ category: 'vase', count: 2 }, { category: 'side_table', count: 3 }] }).map((t) => [t.category, t.count])).toEqual([
      ['side_table', 3],
      ['vase', 2],
    ]);
    expect(categoryTiles(null)).toHaveLength(8);
  });
});

describe('filters', () => {
  it('reads route params like the site reads its query string', () => {
    expect(filtersFromParams({})).toEqual(EMPTY_FURNITURE_FILTERS);
    expect(filtersFromParams({ city: 'Lahore', q: '  onyx table ', minPrice: '1000', maxPrice: 'abc', madeToOrder: '1', slug: 'vases' })).toEqual({ q: 'onyx table', city: 'Lahore', minPrice: 1000, maxPrice: null, madeToOrder: true });
    expect(filtersFromParams({ city: 'all', madeToOrder: 'true', minPrice: ['0'] })).toEqual(EMPTY_FURNITURE_FILTERS);
  });
  it('builds the feed query without empty values', () => {
    expect(feedQueryOf(EMPTY_FURNITURE_FILTERS)).toEqual({});
    expect(feedQueryOf({ q: ' onyx ', city: 'Lahore', minPrice: 1000, maxPrice: 5000, madeToOrder: true }, { category: 'vase' })).toEqual({ category: 'vase', city: 'Lahore', q: 'onyx', minPrice: 1000, maxPrice: 5000, madeToOrder: '1' });
  });
  it('lets the page city win over the filter', () => {
    expect(feedQueryOf({ ...EMPTY_FURNITURE_FILTERS, city: 'Lahore' }, { category: 'vase', city: 'Karachi' })).toEqual({ category: 'vase', city: 'Karachi' });
  });
  it('knows when a filter is on', () => {
    expect(hasFurnitureFilters(EMPTY_FURNITURE_FILTERS)).toBe(false);
    expect(hasFurnitureFilters({ ...EMPTY_FURNITURE_FILTERS, q: '  ' })).toBe(false);
    expect(hasFurnitureFilters({ ...EMPTY_FURNITURE_FILTERS, madeToOrder: true })).toBe(true);
    expect(hasFurnitureFilters({ ...EMPTY_FURNITURE_FILTERS, maxPrice: 10 })).toBe(true);
  });
  it('words the price chip and repairs a swapped range', () => {
    expect(priceChipLabel({ minPrice: null, maxPrice: null })).toBe('Price');
    expect(priceChipLabel({ minPrice: 10000, maxPrice: null })).toBe('From Rs 10,000');
    expect(priceChipLabel({ minPrice: null, maxPrice: 50000 })).toBe('Up to Rs 50,000');
    expect(priceChipLabel({ minPrice: 10000, maxPrice: 50000 })).toBe('Rs 10,000 – 50,000');
    expect(normalizePriceRange(5000, 1000)).toEqual({ minPrice: 1000, maxPrice: 5000 });
    expect(normalizePriceRange(null, 1000)).toEqual({ minPrice: null, maxPrice: 1000 });
    expect(priceFromText('45,000 Rs')).toBe(45000);
    expect(priceFromText('')).toBeNull();
    expect(priceFromText('0')).toBeNull();
  });
  it('counts pieces', () => {
    expect(piecesCountText(1, false)).toBe('1 piece');
    expect(piecesCountText(3, true)).toBe('3 matching pieces');
  });
});

describe('price, stock and specs', () => {
  it('prices through the shared formatter', () => {
    expect(furniturePrice(piece)).toBe('Rs 45,000 per piece');
    expect(furniturePrice({ priceType: 'negotiable', priceAmount: 1500 })).toBe('Rs 1,500 per piece (negotiable)');
    expect(furniturePrice({ priceType: 'on_request', priceAmount: 99 })).toBe('Price on inquiry');
    expect(isPriceOnRequest({ priceType: 'fixed', priceAmount: null })).toBe(true);
    expect(isPriceOnRequest(piece)).toBe(false);
  });
  it('says Imported and nothing more', () => {
    expect(stoneLine(piece)).toBe('Green Hill · Imported');
    expect(stoneLine({ stoneUsed: 'Ziarat White', originType: 'local' })).toBe('Ziarat White');
  });
  it('words availability', () => {
    expect(stockLine(piece)).toBe('2 in stock');
    expect(stockLine({ quantity: 0, madeToOrder: false, leadTimeDays: null, isSample: false })).toBe('Out of stock');
    expect(stockLine({ quantity: 0, madeToOrder: true, leadTimeDays: 21, isSample: false })).toBe('Made to order · 21-day lead time');
    expect(stockLine({ quantity: 1, madeToOrder: true, leadTimeDays: null, isSample: true })).toBe('Showpiece · made to order');
    expect(stockLine({ quantity: 3, madeToOrder: true, leadTimeDays: 10, isSample: false })).toBe('3 in stock · made to order · 10-day lead time');
  });
  it('builds the spec sheet in the site order, with no country anywhere', () => {
    const rows = Object.fromEntries(furnitureSpecs(piece));
    expect(Object.keys(rows)).toEqual(['Type', 'Stone', 'Dimensions', 'Weight', 'Finish', 'Colour', 'Origin', 'Availability', 'Delivery', 'Price', 'Ref']);
    expect(rows.Type).toBe('Side table');
    expect(rows.Dimensions).toBe('60 × 40 × — cm');
    expect(rows.Weight).toBe('35 kg');
    expect(rows.Finish).toBe('Polished');
    expect(rows.Origin).toBe('Imported');
    expect(rows.Delivery).toBe('Arranged by StoneMarket from Islamabad — cost confirmed with your inquiry');
    expect(rows.Ref).toBe('FD-1004');
    const bare = Object.fromEntries(furnitureSpecs({ ...piece, lengthCm: null, widthCm: null, weightKg: null, finish: null, colour: null, originType: 'local', refNumber: null }));
    expect(bare.Dimensions).toBeNull();
    expect(bare.Weight).toBeNull();
    expect(bare.Finish).toBeNull();
    expect(bare.Origin).toBe('Made in Pakistan');
  });
  it('maps media rows for the carousel', () => {
    expect(toListingMedia([{ id: 'a', type: 'video', url: 'u', fallbackUrl: 'f', thumbnailUrl: 't', durationSeconds: 43, isCover: false }])).toEqual([
      { id: 'a', type: 'video', url: 'u', fallbackUrl: 'f', thumbnailUrl: 't', durationSeconds: 43, isCover: false, autoGenerated: false },
    ]);
    expect(toListingMedia(null)).toEqual([]);
  });
  it('shares the canonical page', () => {
    expect(shareMessage(piece, 'https://stonemarket.pk/furniture/x')).toBe('Side Table — Rs 45,000 per piece\nhttps://stonemarket.pk/furniture/x?utm_source=app_share');
  });
});

describe('inquiry', () => {
  const guest = { name: ' Ali Khan ', phone: '0300 1234567' };
  it('caps the pieces at the stock unless the seller makes to order', () => {
    expect(maxPieces({ quantity: 2, madeToOrder: false })).toBe(2);
    expect(maxPieces({ quantity: 0, madeToOrder: false })).toBe(1);
    expect(maxPieces({ quantity: 2, madeToOrder: true })).toBe(FURNITURE_LIMITS.maxQuantity);
    expect(clampPieces(5, { quantity: 2, madeToOrder: false })).toBe(2);
    expect(clampPieces(0, { quantity: 2, madeToOrder: false })).toBe(1);
    expect(clampPieces(Number.NaN, { quantity: 2, madeToOrder: true })).toBe(1);
    expect(clampPieces(2.7, { quantity: 9, madeToOrder: false })).toBe(2);
  });
  it('explains the stock under the stepper', () => {
    expect(piecesHint({ quantity: 2, madeToOrder: true }, 2)).toBe('2 in stock');
    expect(piecesHint({ quantity: 2, madeToOrder: true }, 3)).toBe('2 in stock · made to order for you');
    expect(piecesHint({ quantity: 0, madeToOrder: true }, 1)).toBe('Made to order · made to order for you');
  });
  it('needs a message', () => {
    expect(inquiryProblems({ message: '  ', quantity: 1 })).toEqual({ message: 'Write a short message first' });
    expect(inquiryProblems({ message: 'x'.repeat(2001), quantity: 1 })).toEqual({ message: 'That message is too long' });
    expect(inquiryProblems({ message: 'Is it available?', quantity: 1 })).toEqual({});
  });
  it('sends guest fields only when signed out, and never a honeypot', () => {
    const body = inquiryPayload(piece, { message: ' Is it available? ', quantity: 1 }, false, guest);
    expect(body).toEqual({ listingId: ID, message: 'Is it available?', quantity: 1, madeToOrder: false, name: 'Ali Khan', phone: '03001234567' });
    expect(body).not.toHaveProperty('website');
    expect(inquiryPayload(piece, { message: 'Hi', quantity: 1 }, true, guest)).toEqual({ listingId: ID, message: 'Hi', quantity: 1, madeToOrder: false });
  });
  it('marks made-to-order only past the stock of a made-to-order piece', () => {
    const mto = { id: ID, quantity: 2, madeToOrder: true };
    expect(inquiryPayload(mto, { message: 'Hi', quantity: 2 }, true, guest).madeToOrder).toBe(false);
    expect(inquiryPayload(mto, { message: 'Hi', quantity: 5 }, true, guest)).toMatchObject({ quantity: 5, madeToOrder: true });
    expect(inquiryPayload(piece, { message: 'Hi', quantity: 5 }, true, guest)).toMatchObject({ quantity: 2, madeToOrder: false });
  });
});

describe('thread', () => {
  it('labels every status and falls back to New', () => {
    expect(inquiryStatusMeta('new')).toEqual({ label: 'New', tone: 'info' });
    expect(inquiryStatusMeta('admin_reviewing').label).toBe('Being reviewed');
    expect(inquiryStatusMeta('forwarded').label).toBe('With seller');
    expect(inquiryStatusMeta('converted_to_order')).toEqual({ label: 'Order created', tone: 'success' });
    expect(inquiryStatusMeta('closed').label).toBe('Closed');
    expect(inquiryStatusMeta('something_new').label).toBe('New');
    for (const status of ['new', 'admin_reviewing', 'forwarded', 'converted_to_order', 'closed']) expect(inquiryStatusMeta(status).label).not.toMatch(/admin|dealer/i);
  });
  it('closes the composer only on "closed"', () => {
    expect(threadClosed('closed')).toBe(true);
    expect(threadClosed('converted_to_order')).toBe(false);
    expect(threadClosed('new')).toBe(false);
    expect(becameOrder('converted_to_order')).toBe(true);
    expect(becameOrder('forwarded')).toBe(false);
    expect(CLOSED_NOTE).toMatch(/closed/);
  });
  it('turns messages into bubbles without naming anyone', () => {
    expect(
      toThreadMessages([
        { id: '1', sender: 'buyer', body: 'Hi', createdAt: '2026-10-23T10:00:00.000Z' },
        { id: '2', sender: 'admin', body: 'Salam', createdAt: '2026-10-23T10:05:00.000Z' },
        { id: '3', sender: 'seller', body: 'Available', createdAt: '2026-10-23T10:06:00.000Z' },
      ]),
    ).toEqual([
      { id: '1', body: 'Hi', mine: true, author: undefined, createdAt: '2026-10-23T10:00:00.000Z' },
      { id: '2', body: 'Salam', mine: false, author: 'StoneMarket', createdAt: '2026-10-23T10:05:00.000Z' },
      { id: '3', body: 'Available', mine: false, author: 'Seller', createdAt: '2026-10-23T10:06:00.000Z' },
    ]);
    expect(toThreadMessages(undefined)).toEqual([]);
  });
});
