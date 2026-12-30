import { stoneCategoryChips, localCatalogTree } from '@/features/catalog/chips';
import { isNoPasswordYet, isPhoneTaken, nameProblem, newPasswordProblem, otpProblem } from '@/features/auth/validation';
import type { CatalogTreeNode } from '@shared/catalog-schema';

import {
  firstVideo,
  formatListingPrice,
  groupThousands,
  hasVideo,
  isPriceOnRequest,
  listingHub,
  listingSpecs,
  listingWhatsAppText,
  orderedMedia,
  originLine,
  priceUnitSuffix,
  productLabel,
  shareTitle,
  stoneListingTrail,
  timeAgo,
  titleCase,
  usesHeading,
} from './format';
import type { ListingMedia, PublicListing } from './types';

const base: PublicListing = {
  id: '6b07c9a32735c13fd02ccbd3',
  refNumber: 'SM-1572',
  title: 'Mosaic Marble',
  description: null,
  stoneCategory: 'marble',
  stoneName: 'Mosaic',
  altNames: [],
  brand: 'Ansari Marble Mosaic',
  originType: 'local',
  originCountry: null,
  originCity: null,
  applications: ['flooring'],
  form: 'tile',
  finish: 'unpolished',
  productType: 'mosaic',
  baseColour: 'cream',
  secondaryColour: 'black',
  sizeRangesMm: [],
  bagWeightKg: null,
  surface: null,
  priceAmount: 1500,
  priceUnit: 'per_sqft',
  priceType: 'fixed',
  thicknessMm: 2,
  sizeDescription: null,
  availableQuantity: '5',
  city: 'Faisalabad',
  status: 'active',
  createdAt: '2026-11-26T05:54:43.639Z',
  coverUrl: null,
  media: [],
  seller: { label: 'Verified seller — Faisalabad' },
};

describe('price text (same wording as the buyer site)', () => {
  it('formats the three original units', () => {
    expect(formatListingPrice(base)).toBe('Rs 1,500/sq ft');
    expect(formatListingPrice({ ...base, priceAmount: 12500, priceUnit: 'per_ton' })).toBe('Rs 12,500/ton');
    expect(formatListingPrice({ ...base, priceAmount: 800.4, priceUnit: 'per_piece' })).toBe('Rs 800/piece');
  });
  it('formats the newer units with spaces', () => {
    expect(formatListingPrice({ ...base, priceAmount: 950, priceUnit: 'per_bag', bagWeightKg: 50 })).toBe('Rs 950 / bag (50 kg)');
    expect(priceUnitSuffix('per_kg')).toBe(' / kg');
    expect(priceUnitSuffix('per_running_ft')).toBe(' / running ft');
    expect(priceUnitSuffix('per_cft')).toBe(' / cft');
    expect(priceUnitSuffix(null)).toBe('');
  });
  it('marks negotiable and on-request prices', () => {
    expect(formatListingPrice({ ...base, priceType: 'negotiable' })).toBe('Rs 1,500/sq ft (negotiable)');
    expect(formatListingPrice({ ...base, priceType: 'on_request' })).toBe('Price on request');
    expect(formatListingPrice({ ...base, priceAmount: null })).toBe('Price on request');
    expect(isPriceOnRequest({ priceAmount: 0, priceType: 'fixed' })).toBe(false);
    expect(isPriceOnRequest({ priceAmount: null, priceType: 'fixed' })).toBe(true);
  });
  it('groups thousands without relying on the device locale', () => {
    expect(groupThousands(0)).toBe('0');
    expect(groupThousands(999)).toBe('999');
    expect(groupThousands(1000)).toBe('1,000');
    expect(groupThousands(1234567.6)).toBe('1,234,568');
  });
});

describe('labels', () => {
  it('title-cases enum keys', () => {
    expect(titleCase('sintered_stone')).toBe('Sintered Stone');
    expect(titleCase('marble')).toBe('Marble');
  });
  it('names the product; old rows follow their form', () => {
    expect(productLabel({ productType: null, form: 'finished_piece' })).toBe('Finished Piece');
    expect(productLabel({ productType: null, form: 'slab' })).toBe('Slab');
    expect(productLabel({ productType: 'mosaic', form: 'tile' })).toMatch(/mosaic/i);
  });
});

describe('listingSpecs', () => {
  const labels = (l: PublicListing) => listingSpecs(l).map(([label]) => label);
  const value = (l: PublicListing, label: string) => listingSpecs(l).find(([k]) => k === label)?.[1];

  it('leaves out rows without a value and keeps the web order', () => {
    expect(labels(base)).toEqual(['Category', 'Stone name', 'Brand', 'Product type', 'Colour', 'Finish', 'Thickness', 'Available quantity', 'City', 'Price', 'Ref']);
    expect(value(base, 'Colour')).toBe('Cream with black veining');
    expect(value(base, 'Price')).toBe('Rs 1,500/sq ft');
  });
  it('says "Form" for slab / tile / block / finished piece and shows the finish', () => {
    const slab: PublicListing = { ...base, productType: 'slab', form: 'slab', finish: 'polished' };
    expect(labels(slab)).toContain('Form');
    expect(value(slab, 'Finish')).toBe('Polished');
  });
  it('shows the origin the way the web does', () => {
    expect(value({ ...base, originType: 'imported', originCountry: 'Italy' }, 'Origin')).toBe('Imported — Italy');
    expect(value({ ...base, originType: 'imported', originCountry: null }, 'Origin')).toBe('Imported');
    expect(value({ ...base, originCity: 'Ziarat' }, 'Origin')).toBe('Pakistan — Ziarat');
  });
  it('never carries seller contact details', () => {
    const text = JSON.stringify(listingSpecs(base));
    expect(text).not.toMatch(/phone|whatsapp|seller/i);
  });
});

describe('media', () => {
  const m = (id: string, type: 'video' | 'image', isCover = false): ListingMedia => ({ id, type, url: `u/${id}`, thumbnailUrl: null, durationSeconds: null, isCover, autoGenerated: false });
  it('puts videos first, then the cover, then the other photos', () => {
    expect(orderedMedia([m('a', 'image'), m('b', 'image', true), m('v', 'video')]).map((x) => x.id)).toEqual(['v', 'b', 'a']);
    expect(orderedMedia(null)).toEqual([]);
  });
  it('knows when a listing has video', () => {
    expect(hasVideo({ media: [m('a', 'image')] })).toBe(false);
    expect(hasVideo({ media: [m('a', 'image'), m('v', 'video')] })).toBe(true);
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  it('reads relative for a week, then a date', () => {
    expect(timeAgo('2026-12-01T11:59:40Z', now)).toBe('just now');
    expect(timeAgo('2026-12-01T11:15:00Z', now)).toBe('45m ago');
    expect(timeAgo('2026-12-01T06:00:00Z', now)).toBe('6h ago');
    expect(timeAgo('2026-11-28T12:00:00Z', now)).toBe('3d ago');
    expect(timeAgo('2026-11-01T12:00:00Z', now)).toBe('1 Nov 2026');
    expect(timeAgo('not a date', now)).toBe('');
  });
});

describe('category chips', () => {
  it('lists the stone materials from the bundled catalogue when there are no counts', () => {
    const chips = stoneCategoryChips(localCatalogTree());
    expect(chips.length).toBeGreaterThan(3);
    expect(chips.map((c) => c.slug)).toEqual(expect.arrayContaining(['marble', 'granite', 'onyx']));
    expect(chips.every((c) => c.count === undefined)).toBe(true);
  });
  it('with live counts shows only stocked nodes, most stocked first', () => {
    const counts: Record<string, number> = { marble: 296, granite: 149, onyx: 4 };
    const withCounts = (nodes: CatalogTreeNode[]): CatalogTreeNode[] => nodes.map((n) => ({ ...n, count: counts[n.key] ?? 0, children: withCounts(n.children) }));
    const chips = stoneCategoryChips(withCounts(localCatalogTree()));
    expect(chips.map((c) => c.slug)).toEqual(['marble', 'granite', 'onyx']);
    expect(chips[0]).toMatchObject({ label: 'Marble', count: 296 });
  });
  it('never offers another section as a stone chip', () => {
    const slugs = stoneCategoryChips(localCatalogTree(), 100).map((c) => c.slug);
    for (const other of ['furniture', 'machinery', 'blocks', 'services']) expect(slugs).not.toContain(other);
  });
});

describe('auth form rules', () => {
  it('new passwords: 8+ characters, not only digits', () => {
    expect(newPasswordProblem('')).toBeTruthy();
    expect(newPasswordProblem('abc1234')).toMatch(/8 characters/);
    expect(newPasswordProblem('12345678')).toMatch(/letter/);
    expect(newPasswordProblem('stone1234')).toBeNull();
  });
  it('names and codes', () => {
    expect(nameProblem(' ')).toBeTruthy();
    expect(nameProblem('A')).toBeTruthy();
    expect(nameProblem('Ali Raza')).toBeNull();
    expect(otpProblem('12345')).toBeTruthy();
    expect(otpProblem('12345a')).toBeTruthy();
    expect(otpProblem('123456')).toBeNull();
  });
  it('recognises the API’s guest-account and duplicate answers', () => {
    expect(isNoPasswordYet('No password set for this number yet — tap Sign up to create one')).toBe(true);
    expect(isNoPasswordYet('Incorrect phone number or password')).toBe(false);
    expect(isPhoneTaken('An account with this phone already exists')).toBe(true);
  });
});

describe('stoneListingTrail (port of the buyer site)', () => {
  const slugs = (l: Parameters<typeof stoneListingTrail>[0]) => stoneListingTrail(l).map((c) => c.slug);
  it('the deepest product node wins', () => {
    expect(stoneListingTrail({ stoneCategory: 'marble', productType: 'slab', form: 'slab' })).toEqual([
      { label: 'Stone products', slug: 'stone-products' },
      { label: 'Tiles & slabs', slug: 'tiles-and-slabs' },
    ]);
    expect(slugs({ stoneCategory: 'granite', productType: 'paver', form: 'finished_piece' })).toEqual(['stone-products', 'landscaping-paving', 'pavers-cobbles']);
    expect(slugs({ stoneCategory: 'marble', productType: 'chips', form: 'finished_piece' })).toEqual(['stone-products', 'chips-powder-pebbles']);
  });
  it('old rows without a product type are read through their form', () => {
    expect(slugs({ stoneCategory: 'granite', form: 'tile' })).toEqual(['stone-products', 'tiles-and-slabs']);
  });
  it('a type without a product node follows the material path', () => {
    expect(slugs({ stoneCategory: 'marble', productType: 'block', form: 'block' })).toEqual(['natural-stone', 'marble']);
  });
  it('gives nothing when no node matches, and never leaves stone', () => {
    expect(stoneListingTrail({ stoneCategory: 'other', productType: 'block', form: 'block' })).toEqual([]);
    for (const type of ['slab', 'block', 'paver', 'chips', 'monument'])
      for (const other of ['blocks', 'machinery', 'furniture', 'services', 'supplies']) expect(slugs({ stoneCategory: 'marble', productType: type, form: 'finished_piece' })).not.toContain(other);
  });
});

describe('detail-page lines', () => {
  it('files a listing under the hub the API names', () => {
    expect(listingHub({ hubName: 'Marble Chips', stoneName: 'Amrid Green' })).toEqual({ name: 'Marble Chips', slug: 'marble-chips' });
    expect(listingHub({ stoneName: 'Black & Gold Marble' })).toEqual({ name: 'Black & Gold Marble', slug: 'black-gold-marble' });
  });
  it('origin: imported shows the country only when the API sends it', () => {
    expect(originLine({ originType: 'imported', originCountry: 'Italy', originCity: null })).toBe('Imported from Italy');
    expect(originLine({ originType: 'imported', originCountry: null, originCity: null })).toBeNull();
    expect(originLine({ originType: 'local', originCountry: null, originCity: 'Ziarat' })).toBe('Quarried in Ziarat');
    expect(originLine({ originType: 'local', originCountry: null, originCity: null })).toBeNull();
  });
  it('uses heading follows the product type', () => {
    expect(usesHeading({ productType: 'chips', form: 'finished_piece' })).toBe('Used for');
    expect(usesHeading({ productType: 'slab', form: 'slab' })).toBe('Suitable for');
  });
  it('share title and WhatsApp text never carry a seller', () => {
    expect(shareTitle(base)).toBe('Mosaic — Faisalabad | StoneMarket');
    expect(listingWhatsAppText(base)).toBe('Assalam o alaikum, I want to ask about stone on StoneMarket: Mosaic Marble (SM-1572)');
    expect(listingWhatsAppText({ title: 'Mosaic Marble', refNumber: null })).toBe('Assalam o alaikum, I want to ask about stone on StoneMarket: Mosaic Marble');
  });
  it('finds the first video', () => {
    expect(firstVideo({ media: [] })).toBeNull();
    const media = [
      { id: 'a', type: 'image', url: 'https://x/a.jpg' },
      { id: 'b', type: 'video', url: 'https://x/b.m3u8' },
    ] as ListingMedia[];
    expect(firstVideo({ media })?.id).toBe('b');
  });
});
