import {
  activeFilter,
  blockQuantityText,
  blockRow,
  countBySection,
  enabledVerticals,
  machineryRow,
  mergeInquiryRows,
  previewOf,
  rowLabel,
  stonePriceLabel,
  threadRow,
  toThreadMessages,
} from './list-model';
import type { BlockLead, MachineryLead, ThreadInquiry } from './types';

const thread = (over: Partial<ThreadInquiry> = {}): ThreadInquiry => ({
  id: '6b211242a9009249e38fedf7',
  refNumber: 'Q-10034',
  status: 'new',
  createdAt: '2026-12-15T10:11:14.624Z',
  updatedAt: '2026-12-15T10:11:14.624Z',
  listing: { id: 'l1', refNumber: 'SM-1572', title: 'Mosaic Marble', stoneName: 'Mosaic', city: 'Faisalabad', priceAmount: 1500, priceUnit: 'per_sqft', priceType: 'fixed', coverUrl: 'https://cdn.example/x.jpg' },
  messages: [{ id: 'm1', sender: 'buyer', body: 'Is this  available\nin 18 mm?', createdAt: '2026-12-15T10:11:14.624Z' }],
  ...over,
});

const machinery = (over: Partial<MachineryLead> = {}): MachineryLead => ({
  id: 'm-1',
  refNumber: 'Q-10040',
  status: 'contacted',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
  message: 'Need it delivered to Karachi',
  wanted: false,
  listing: { id: 'ml', refNumber: 'MC-1001', title: 'Bridge saw 3.5 m', location: 'Lahore', priceAmount: 4500000, currency: 'PKR', coverUrl: null, path: '/machinery/bridge-saw-ml' },
  ...over,
});

const block = (over: Partial<BlockLead> = {}): BlockLead => ({
  id: 'b-1',
  refNumber: 'Q-10050',
  status: 'quoted',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-14T00:00:00.000Z',
  message: null,
  blocksWanted: 3,
  quantity: null,
  quantityUnit: null,
  targetPriceUsd: null,
  listing: { id: 'bl', refNumber: 'IM-1001', title: 'Carrara block', originCountry: 'IT', direction: 'import', priceLabel: 'US$ 300 / tonne · FOB Carrara', coverUrl: null, path: '/blocks/carrara-bl' },
  ...over,
});

describe('thread rows', () => {
  it('builds a stone row with the price as the site words it', () => {
    const row = threadRow('stone', thread());
    expect(row).toMatchObject({ key: 'stone:6b211242a9009249e38fedf7', vertical: 'stone', ref: 'Q-10034', title: 'Mosaic', status: 'new', thread: true });
    expect(row.preview).toBe('You: Is this available in 18 mm?');
    expect(row.detail).toBe('Rs 1,500/sq ft · Faisalabad');
    expect(row.coverUrl).toBe('https://cdn.example/x.jpg');
  });

  it('prefixes the last message by who wrote it — never a name', () => {
    const at = '2026-12-15T10:11:14.624Z';
    expect(previewOf({ messages: [{ id: '1', sender: 'admin', body: 'We confirmed the rate.', createdAt: at }] })).toBe('We confirmed the rate.');
    expect(previewOf({ messages: [{ id: '1', sender: 'seller', body: 'In stock.', createdAt: at }] })).toBe('Seller: In stock.');
    expect(previewOf({ messages: [] })).toBe('No messages');
  });

  it('says "Price on request" when the listing has no price', () => {
    expect(stonePriceLabel({ priceAmount: null, priceUnit: 'per_sqft', priceType: 'fixed' })).toBe('Price on request');
    expect(stonePriceLabel({ priceAmount: 900, priceUnit: 'per_sqft', priceType: 'on_request' })).toBe('Price on request');
  });

  it('uses the API price label for furniture and supplies, with the quantity asked', () => {
    const furniture = threadRow('furniture', thread({ quantity: 4, listing: { ...thread().listing!, stoneName: 'Marble console table', priceLabel: 'Rs 85,000', city: 'Lahore', path: '/furniture/x' } }));
    expect(furniture.title).toBe('Marble console table');
    expect(furniture.detail).toBe('4 pieces · Rs 85,000 · Lahore');
    const supplies = threadRow('supplies', thread({ status: 'quoted', quantity: 20, listing: { ...thread().listing!, stoneName: 'Diamond blade 350 mm', priceLabel: 'Rs 9,500 / piece', city: 'Karachi' } }));
    expect(supplies.detail).toBe('Qty 20 · Rs 9,500 / piece · Karachi');
    expect(supplies.vertical).toBe('supplies');
  });

  it('survives a thread whose listing was removed', () => {
    const row = threadRow('supplies', thread({ listing: null }));
    expect(row.title).toBe('Supplies inquiry');
    expect(row.detail).toBeNull();
    expect(row.coverUrl).toBeNull();
  });
});

describe('lead rows', () => {
  it('builds a machinery row', () => {
    const row = machineryRow(machinery());
    expect(row).toMatchObject({ key: 'machinery:m-1', title: 'Bridge saw 3.5 m', preview: 'Need it delivered to Karachi', thread: false });
    expect(row.detail).toBe('Rs 4,500,000 · Lahore');
  });

  it('words a "wanted" request without a listing', () => {
    const row = machineryRow(machinery({ listing: null, wanted: true, message: '' }));
    expect(row.title).toBe('Wanted request');
    expect(row.preview).toBe('StoneMarket is sourcing this for you');
    expect(row.detail).toBeNull();
  });

  it('builds a block row with the quantity and the listing price', () => {
    expect(blockRow(block())).toMatchObject({ key: 'blocks:b-1', title: 'Carrara block', preview: 'Quote requested', detail: '3 blocks · US$ 300 / tonne · FOB Carrara' });
    expect(blockRow(block({ listing: null })).title).toBe('Block quote request');
  });

  it('prefers the newer quantity + unit over the old block count', () => {
    expect(blockQuantityText({ quantity: 40, quantityUnit: 'tonnes', blocksWanted: 3 })).toBe('40 tonnes');
    expect(blockQuantityText({ quantity: 12, quantityUnit: 'm3', blocksWanted: null })).toBe('12 m³');
    expect(blockQuantityText({ quantity: 1, quantityUnit: 'blocks', blocksWanted: null })).toBe('1 block');
    expect(blockQuantityText({ quantity: null, quantityUnit: null, blocksWanted: 1 })).toBe('1 block');
    expect(blockQuantityText({ quantity: null, quantityUnit: null, blocksWanted: null })).toBeNull();
  });
});

describe('the merged list', () => {
  const stone = [threadRow('stone', thread({ id: 's1', updatedAt: '2026-12-15T10:00:00.000Z' })), threadRow('stone', thread({ id: 's2', updatedAt: '2026-12-11T10:00:00.000Z' }))];
  const leads = [machineryRow(machinery()), blockRow(block())];

  it('puts the newest activity first across sections', () => {
    expect(mergeInquiryRows([stone, leads]).map((r) => r.key)).toEqual(['stone:s1', 'blocks:b-1', 'machinery:m-1', 'stone:s2']);
  });

  it('keeps a stable order for equal times and tolerates a section that failed to load', () => {
    const a = threadRow('stone', thread({ id: 'a', updatedAt: '2026-12-15T10:00:00.000Z' }));
    const b = threadRow('furniture', thread({ id: 'b', updatedAt: '2026-12-15T10:00:00.000Z' }));
    expect(mergeInquiryRows([[a], undefined, null, [b]]).map((r) => r.key)).toEqual(['furniture:b', 'stone:a']);
    expect(mergeInquiryRows([[b], [a]]).map((r) => r.key)).toEqual(['furniture:b', 'stone:a']);
  });

  it('narrows to one section', () => {
    expect(mergeInquiryRows([stone, leads], 'blocks').map((r) => r.key)).toEqual(['blocks:b-1']);
    expect(mergeInquiryRows([stone, leads], 'supplies')).toEqual([]);
  });

  it('counts rows per chip', () => {
    expect(countBySection([stone, leads, undefined])).toEqual({ all: 4, stone: 2, furniture: 0, supplies: 0, machinery: 1, blocks: 1 });
  });
});

describe('sections on offer', () => {
  it('always has stone; the others follow their flags', () => {
    expect(enabledVerticals({})).toEqual(['stone']);
    expect(enabledVerticals({ furniture: true, blocks: true, machinery: false })).toEqual(['stone', 'furniture', 'blocks']);
    expect(enabledVerticals({ furniture: true, supplies: true, machinery: true, blocks: true })).toEqual(['stone', 'furniture', 'supplies', 'machinery', 'blocks']);
  });

  it('drops a filter whose section was switched off', () => {
    expect(activeFilter('machinery', { machinery: true })).toBe('machinery');
    expect(activeFilter('machinery', {})).toBe('all');
    expect(activeFilter('stone', {})).toBe('stone');
    expect(activeFilter('all', {})).toBe('all');
  });
});

describe('thread messages and row labels', () => {
  it('maps senders to sides and authors, never a name', () => {
    const out = toThreadMessages([
      { id: 'a', sender: 'buyer', body: 'Hello', createdAt: '2026-12-15T10:00:00.000Z' },
      { id: 'b', sender: 'admin', body: 'Salam', createdAt: '2026-12-15T10:01:00.000Z' },
      { id: 'c', sender: 'seller', body: '', preview: '📷 Photo', createdAt: '2026-12-15T10:02:00.000Z' },
    ]);
    expect(out.map((m) => [m.mine, m.author, m.body])).toEqual([
      [true, undefined, 'Hello'],
      [false, 'StoneMarket', 'Salam'],
      [false, 'Seller', '📷 Photo'],
    ]);
    expect(toThreadMessages(null)).toEqual([]);
  });

  it('falls back to the attachment summary in the list preview', () => {
    expect(previewOf({ messages: [{ id: 'x', sender: 'admin', body: '', preview: '🎤 Voice message (0:07)', createdAt: '2026-12-15T10:00:00.000Z' }] })).toBe('🎤 Voice message (0:07)');
  });

  it('builds the accessibility line of a row', () => {
    expect(rowLabel(threadRow('stone', thread()), 'New')).toBe('Q-10034, Mosaic, New, You: Is this available in 18 mm?');
  });
});
