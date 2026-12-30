import {
  DELIVERY_HIDDEN_NOTE,
  agreedPriceLabel,
  deliveryAddressText,
  historyEntries,
  inOrderTab,
  money,
  nextStepNote,
  orderApiBase,
  orderSubtitle,
  orderTabChips,
  orderTitle,
  orderVerticals,
  parseOrderVertical,
  paymentLines,
  safeProofUrl,
  sellerSeesDelivery,
} from './model';
import type { SellerOrder } from './types';

const order = (over: Partial<SellerOrder> = {}): SellerOrder => ({
  id: '6b211242a9009249e38fedf7',
  inquiryId: '6b211242a9009249e38fedf0',
  listing: { id: 'l1', title: 'Ziarat White Marble Slabs', stoneName: 'Ziarat White', city: 'Lahore' },
  status: 'advance_received',
  agreedPriceAmount: 450,
  agreedPriceUnit: 'per_sqft',
  quantityDescription: '2,000 sq ft',
  deliveryAddress: null,
  deliveryNotes: null,
  advanceAmount: 200000,
  advanceStatus: 'received',
  balanceAmount: 700000,
  balanceStatus: 'pending',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-03T10:00:00.000Z',
  statusHistory: [],
  buyer: { name: 'Buyer (via StoneMarket)' },
  ...over,
});

describe('sections', () => {
  it('offers furniture only when the line is open', () => {
    expect(orderVerticals(false)).toEqual(['stone']);
    expect(orderVerticals(true)).toEqual(['stone', 'furniture']);
    expect(parseOrderVertical('furniture')).toBe('furniture');
    expect(parseOrderVertical(['furniture'])).toBe('furniture');
    expect(parseOrderVertical('furniture', ['stone'])).toBe('stone');
    expect(parseOrderVertical('supplies')).toBe('stone');
    expect(parseOrderVertical(undefined)).toBe('stone');
  });

  it('maps each section to its API base', () => {
    expect(orderApiBase('stone')).toBe('/api/orders');
    expect(orderApiBase('furniture')).toBe('/api/furniture/orders');
  });
});

describe('tabs', () => {
  it('counts each tab and leaves empty ones out', () => {
    const rows = [{ status: 'new' }, { status: 'sent_to_seller' }, { status: 'in_delivery' }, { status: 'settled' }];
    expect(orderTabChips(rows)).toEqual([
      { key: 'all', label: 'All', count: 4 },
      { key: 'yours', label: 'With you', count: 2 },
      { key: 'active', label: 'Being arranged', count: 1 },
      { key: 'done', label: 'Delivered', count: 1 },
    ]);
    expect(orderTabChips([])).toEqual([{ key: 'all', label: 'All', count: 0 }]);
  });

  it('places every pipeline status in exactly one tab besides All', () => {
    for (const status of ['new', 'confirmed', 'advance_received', 'sent_to_seller', 'in_delivery', 'delivered', 'settled', 'cancelled', 'disputed']) {
      expect((['active', 'yours', 'done', 'exit'] as const).filter((tab) => inOrderTab(status, tab))).toHaveLength(1);
      expect(inOrderTab(status, 'all')).toBe(true);
    }
  });
});

describe('wording', () => {
  it('formats money and the agreed price', () => {
    expect(money(1250000)).toBe('Rs 1,250,000');
    expect(money(null)).toBe('—');
    expect(agreedPriceLabel(order())).toBe('Rs 450/sq ft');
    expect(agreedPriceLabel(order({ agreedPriceAmount: 18000, agreedPriceUnit: 'per_piece' }))).toBe('Rs 18,000/piece');
    expect(agreedPriceLabel(order({ agreedPriceAmount: 950, agreedPriceUnit: 'per_bag' }))).toBe('Rs 950 / bag');
    expect(agreedPriceLabel(order({ agreedPriceUnit: null }))).toBe('Rs 450');
    expect(agreedPriceLabel(order({ agreedPriceAmount: null }))).toBe('—');
  });

  it('titles an order by its listing', () => {
    expect(orderTitle(order())).toBe('Ziarat White Marble Slabs');
    expect(orderSubtitle(order())).toBe('Ziarat White · Lahore');
    expect(orderTitle(order({ listing: null }))).toBe('Order');
    expect(orderSubtitle(order({ listing: null }))).toBe('');
    expect(orderSubtitle(order({ listing: { id: 'f1', title: 'Onyx basin', stoneName: 'Onyx', stoneUsed: 'Onyx', city: 'Karachi', refNumber: 'FD-12' } }))).toBe('Onyx · Karachi · FD-12');
  });

  it('words the two payment lines', () => {
    expect(paymentLines(order())).toEqual([
      { key: 'advance', label: 'Advance', text: 'Rs 200,000 · received', received: true },
      { key: 'balance', label: 'Balance', text: 'Rs 700,000 · pending', received: false },
    ]);
    expect(paymentLines(order({ advanceAmount: null, advanceStatus: 'pending', balanceAmount: null, balanceStatus: null })).map((l) => l.text)).toEqual(['Pending', '—']);
  });
});

describe('delivery', () => {
  it('knows when the API hands the address to the seller', () => {
    expect(['sent_to_seller', 'in_delivery', 'delivered', 'settled', 'disputed'].every(sellerSeesDelivery)).toBe(true);
    expect(['new', 'confirmed', 'advance_received', 'cancelled', undefined].some(sellerSeesDelivery)).toBe(false);
  });

  it('explains a hidden address instead of showing a dash', () => {
    expect(deliveryAddressText(order())).toBe(DELIVERY_HIDDEN_NOTE);
    expect(deliveryAddressText(order({ status: 'sent_to_seller', deliveryAddress: 'Plot 4, DHA Phase 6, Lahore' }))).toBe('Plot 4, DHA Phase 6, Lahore');
    expect(deliveryAddressText(order({ status: 'delivered', deliveryAddress: null }))).toBe('—');
  });

  it('opens only http(s) proof links', () => {
    expect(safeProofUrl(' https://cdn.example.com/proof.jpg ')).toBe('https://cdn.example.com/proof.jpg');
    expect(safeProofUrl('javascript:alert(1)')).toBeNull();
    expect(safeProofUrl('see whatsapp')).toBeNull();
    expect(safeProofUrl(null)).toBeNull();
  });
});

describe('history', () => {
  it('puts the oldest first and the current status last', () => {
    const entries = historyEntries([
      { id: 'h2', status: 'confirmed', note: ' Rate agreed ', at: '2026-03-02T10:00:00.000Z' },
      { id: 'h1', status: 'new', note: 'Order created by admin', at: '2026-03-01T10:00:00.000Z' },
      { id: '', status: 'some_new_status', note: null, at: '2026-03-03T10:00:00.000Z' },
    ]);
    expect(entries).toEqual([
      { key: 'h1', title: 'New', note: 'Order created by admin', at: '2026-03-01T10:00:00.000Z' },
      { key: 'h2', title: 'Confirmed', note: 'Rate agreed', at: '2026-03-02T10:00:00.000Z' },
      { key: 'some_new_status:2026-03-03T10:00:00.000Z:2', title: 'Some new status', note: null, at: '2026-03-03T10:00:00.000Z' },
    ]);
    expect(historyEntries(null)).toEqual([]);
  });

  it('has a next-step line for every status', () => {
    expect(nextStepNote('sent_to_seller')).toMatch(/with you/);
    expect(nextStepNote('whatever')).toBe('The StoneMarket team manages this order.');
  });
});
