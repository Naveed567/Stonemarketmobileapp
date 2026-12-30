import {
  inInquiryTab,
  inquiryApiBase,
  inquiryPriceLabel,
  inquirySubtitle,
  inquiryTabChips,
  inquiryTitle,
  inquiryVerticals,
  isConverted,
  isThreadClosed,
  latestLine,
  leadCountLine,
  leadCountRows,
  leadTotals,
  messageText,
  parseInquiryVertical,
  quantityLine,
  toThreadMessages,
} from './model';
import type { InquiryListing, InquiryMessage, SellerInquiry } from './types';

const listing = (over: Partial<InquiryListing> = {}): InquiryListing => ({
  id: 'l1',
  refNumber: 'SM-1001',
  title: 'Ziarat White Marble Slabs',
  stoneName: 'Ziarat White',
  city: 'Lahore',
  priceAmount: 450,
  priceUnit: 'per_sqft',
  priceType: 'fixed',
  coverUrl: null,
  ...over,
});

const message = (over: Partial<InquiryMessage> = {}): InquiryMessage => ({ id: 'm1', sender: 'buyer', body: 'Is this available?', createdAt: '2026-03-01T10:00:00.000Z', attachments: [], readAt: null, preview: 'Is this available?', ...over });

const inquiry = (over: Partial<SellerInquiry> = {}): SellerInquiry => ({
  id: '6b211242a9009249e38fedf7',
  refNumber: 'Q-10012',
  status: 'forwarded',
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-02T10:00:00.000Z',
  listing: listing(),
  buyer: { name: 'Buyer (via StoneMarket)' },
  messages: [message()],
  ...over,
});

describe('sections', () => {
  it('always offers stone, the others only when the line is open', () => {
    expect(inquiryVerticals(() => false)).toEqual(['stone']);
    expect(inquiryVerticals((l) => l === 'supplies')).toEqual(['stone', 'supplies']);
    expect(inquiryVerticals(() => true)).toEqual(['stone', 'furniture', 'supplies']);
  });

  it('reads ?vertical= and refuses a section the seller does not have', () => {
    expect(parseInquiryVertical('furniture')).toBe('furniture');
    expect(parseInquiryVertical(['supplies', 'x'])).toBe('supplies');
    expect(parseInquiryVertical('machinery')).toBe('stone');
    expect(parseInquiryVertical(undefined)).toBe('stone');
    expect(parseInquiryVertical('furniture', ['stone', 'supplies'])).toBe('stone');
  });

  it('maps each section to its API base', () => {
    expect(inquiryApiBase('stone')).toBe('/api/inquiries');
    expect(inquiryApiBase('furniture')).toBe('/api/furniture/inquiries');
    expect(inquiryApiBase('supplies')).toBe('/api/supplies/inquiries');
  });
});

describe('status rules', () => {
  it('closes the composer on closed / won / lost only', () => {
    expect(['closed', 'won', 'lost'].map(isThreadClosed)).toEqual([true, true, true]);
    expect(['forwarded', 'converted_to_order', 'new', 'contacted', 'quoted', undefined].map(isThreadClosed)).toEqual([false, false, false, false, false, false]);
    expect(isConverted('converted_to_order')).toBe(true);
    expect(isConverted('forwarded')).toBe(false);
  });

  it('counts the stone / furniture tabs', () => {
    const rows = [{ status: 'forwarded' }, { status: 'forwarded' }, { status: 'converted_to_order' }];
    expect(inquiryTabChips('stone', rows)).toEqual([
      { key: 'all', label: 'All', count: 3 },
      { key: 'open', label: 'New leads', count: 2 },
      { key: 'order', label: 'Order created', count: 1 },
    ]);
    expect(inInquiryTab('furniture', 'forwarded', 'open')).toBe(true);
    expect(inInquiryTab('furniture', 'converted_to_order', 'open')).toBe(false);
  });

  it('counts the supplies pipeline tabs', () => {
    const rows = [{ status: 'new' }, { status: 'quoted' }, { status: 'won' }, { status: 'lost' }];
    expect(inquiryTabChips('supplies', rows).map((t) => [t.key, t.count])).toEqual([
      ['all', 4],
      ['open', 2],
      ['won', 1],
      ['closed', 1],
    ]);
    expect(inInquiryTab('supplies', 'contacted', 'open')).toBe(true);
    expect(inInquiryTab('supplies', 'lost', 'closed')).toBe(true);
  });

  it('treats a tab the section does not have as "All"', () => {
    expect(inInquiryTab('stone', 'forwarded', 'won')).toBe(true);
  });
});

describe('rows', () => {
  it('titles a thread by the stone name, then the title', () => {
    expect(inquiryTitle(inquiry())).toBe('Ziarat White');
    expect(inquiryTitle(inquiry({ listing: listing({ stoneName: ' ' }) }))).toBe('Ziarat White Marble Slabs');
    expect(inquiryTitle(inquiry({ listing: null }))).toBe('Listing');
  });

  it('words the price per section', () => {
    expect(inquiryPriceLabel('stone', listing())).toBe('Rs 450/sq ft');
    expect(inquiryPriceLabel('stone', listing({ priceType: 'negotiable', priceAmount: 12500, priceUnit: 'per_ton' }))).toBe('Rs 12,500/ton (negotiable)');
    expect(inquiryPriceLabel('stone', listing({ priceType: 'on_request' }))).toBe('Price on request');
    expect(inquiryPriceLabel('stone', listing({ priceAmount: null }))).toBe('Price on request');
    expect(inquiryPriceLabel('furniture', listing({ priceLabel: 'Rs 18,000 / piece' }))).toBe('Rs 18,000 / piece');
    expect(inquiryPriceLabel('supplies', listing({ priceAmount: null, priceLabel: null, currency: 'PKR', priceUnit: 'per_piece' }))).toBe('Price on inquiry');
    expect(inquiryPriceLabel('stone', null)).toBeNull();
  });

  it('shows the last message, marking the seller’s own', () => {
    expect(latestLine(inquiry())).toBe('Is this available?');
    expect(latestLine(inquiry({ messages: [message({ sender: 'seller', body: 'Yes, 2,000 sq ft in stock' })] }))).toBe('You: Yes, 2,000 sq ft in stock');
    expect(latestLine(inquiry({ messages: [] }))).toBe('No messages yet');
  });

  it('falls back to the attachment summary when a message has no text', () => {
    expect(messageText({ body: '', preview: '📷 Photo' })).toBe('📷 Photo');
    expect(messageText({ body: '  ', preview: null })).toBe('Attachment');
    expect(latestLine(inquiry({ messages: [message({ sender: 'admin', body: '', preview: '🎤 Voice message (0:07)' })] }))).toBe('🎤 Voice message (0:07)');
  });

  it('builds the second line and the quantity line', () => {
    expect(inquirySubtitle(inquiry())).toBe('Q-10012 · SM-1001 · Lahore');
    expect(inquirySubtitle(inquiry({ refNumber: null, listing: null }))).toBe('');
    expect(quantityLine('furniture', { quantity: 3, madeToOrder: true })).toBe('3 pieces asked · made to order');
    expect(quantityLine('furniture', { quantity: 1, madeToOrder: false })).toBe('1 piece asked');
    expect(quantityLine('supplies', { quantity: 1200 })).toBe('Quantity asked: 1,200');
    expect(quantityLine('supplies', { quantity: null })).toBeNull();
    expect(quantityLine('stone', { quantity: 5 })).toBeNull();
  });

  it('never carries a buyer identity into the bubbles', () => {
    const bubbles = toThreadMessages([
      message({ id: 'b', sender: 'seller', body: 'Yes', createdAt: '2026-03-01T11:00:00.000Z' }),
      message({ id: 'a', createdAt: '2026-03-01T10:00:00.000Z' }),
      message({ id: 'c', sender: 'admin', body: '', preview: '📷 Photo', createdAt: '2026-03-01T12:00:00.000Z' }),
    ]);
    expect(bubbles.map((b) => b.id)).toEqual(['a', 'b', 'c']);
    expect(bubbles[2]).toEqual({ id: 'c', sender: 'admin', body: '📷 Photo', createdAt: '2026-03-01T12:00:00.000Z' });
    expect(toThreadMessages(null)).toEqual([]);
  });
});

describe('machinery / blocks counts', () => {
  const rows = [
    { id: 'a', title: 'Bridge saw', refNumber: 'MC-1', status: 'active', coverUrl: 'https://cdn/x.jpg', inquiryCount: 3, openInquiryCount: 1 },
    { id: 'b', title: 'Polisher', status: 'active', inquiryCount: 0, openInquiryCount: 0 },
    { id: 'c', title: 'Gang saw', status: 'archived', inquiryCount: 5, openInquiryCount: 4 },
    { id: 'd', title: 'Crane', status: 'draft' },
    { id: 'e', title: 'Cutter', status: 'active', inquiryCount: 2, openInquiryCount: 9 },
  ];

  it('keeps listings with inquiries, most open first', () => {
    const out = leadCountRows(rows);
    expect(out.map((r) => r.id)).toEqual(['c', 'e', 'a']);
    expect(out[1]).toEqual({ id: 'e', title: 'Cutter', refNumber: null, status: 'active', coverUrl: null, total: 2, open: 2 });
    expect(leadCountRows(null)).toEqual([]);
  });

  it('adds up and words the counts', () => {
    expect(leadTotals(leadCountRows(rows))).toEqual({ total: 10, open: 7 });
    expect(leadCountLine({ total: 1, open: 1 }, ['inquiry', 'inquiries'])).toBe('1 inquiry · StoneMarket is handling 1');
    expect(leadCountLine({ total: 3, open: 0 }, ['quote request', 'quote requests'])).toBe('3 quote requests · all closed');
  });
});
