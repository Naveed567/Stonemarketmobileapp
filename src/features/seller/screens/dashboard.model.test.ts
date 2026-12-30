import { activeOrders, attentionItems, lineRoute, lineRowText, listingCounts, newLeads, ordersWithSeller, quickAdd, views30 } from './dashboard.model';

const video = (processingStatus: string) => ({ type: 'video', processingStatus });
const photo = { type: 'image', processingStatus: null };

describe('dashboard counts', () => {
  it('counts listings by state', () => {
    const counts = listingCounts([
      { status: 'active', media: [video('ready'), photo] },
      { status: 'active', media: [] },
      { status: 'pending_review', media: [video('processing')] },
      { status: 'approved_pending_encode', media: [video('processing')] },
      { status: 'draft', media: [video('failed')] },
      { status: 'draft', media: [video('failed'), video('ready')] },
      { status: 'rejected' },
      { status: 'archived', media: [video('failed')] },
      { status: 'sold', media: [video('uploading')] },
    ]);
    expect(counts).toEqual({ total: 9, live: 2, inReview: 1, drafts: 2, rejected: 1, processing: 2, videoFailed: 1 });
    expect(listingCounts(null)).toEqual({ total: 0, live: 0, inReview: 0, drafts: 0, rejected: 0, processing: 0, videoFailed: 0 });
  });

  it('counts new leads and orders', () => {
    expect(newLeads([{ status: 'forwarded' }, { status: 'converted_to_order' }, { status: 'forwarded' }])).toBe(2);
    expect(newLeads(undefined)).toBe(0);
    const orders = [{ status: 'new' }, { status: 'sent_to_seller' }, { status: 'in_delivery' }, { status: 'delivered' }, { status: 'cancelled' }];
    expect(ordersWithSeller(orders)).toBe(2);
    expect(activeOrders(orders)).toBe(3);
  });

  it('sums the 30-day views', () => {
    expect(views30({ a: { views: { d30: 12 } }, b: { views: { d30: 30 } }, c: {} })).toBe(42);
    expect(views30(undefined)).toBe(0);
  });
});

describe('what needs attention', () => {
  const none = { listings: listingCounts([]), newLeads: 0, ordersWithSeller: 0, termsDue: [], pendingLines: [] };

  it('is empty when there is nothing to do', () => {
    expect(attentionItems(none)).toEqual([]);
    expect(attentionItems({ ...none, listings: null })).toEqual([]);
  });

  it('puts terms and problems before news, and waiting last', () => {
    const items = attentionItems({
      listings: { total: 9, live: 2, inReview: 1, drafts: 2, rejected: 1, processing: 2, videoFailed: 1 },
      newLeads: 3,
      ordersWithSeller: 1,
      termsDue: ['Machinery'],
      pendingLines: ['Supplies'],
    });
    expect(items.map((i) => i.key)).toEqual(['terms', 'rejected', 'video-failed', 'leads', 'orders', 'drafts', 'processing', 'review', 'lines']);
    expect(items.map((i) => i.title)).toEqual([
      'Accept the Machinery terms',
      '1 listing rejected',
      '1 video failed to process',
      '3 new leads',
      '1 order is with you',
      '2 drafts not submitted',
      '2 videos are still processing',
      '1 listing in review',
      'Supplies — waiting for approval',
    ]);
    expect(items.find((i) => i.key === 'leads')!.route).toBe('/dashboard/inquiries');
    expect(items.find((i) => i.key === 'processing')!.route).toBeNull();
    expect(items.find((i) => i.key === 'terms')!.route).toBe('/dashboard/account/lines');
  });
});

describe('lines on the dashboard', () => {
  it('routes each line to its section', () => {
    expect(lineRoute('stone')).toBe('/dashboard/listings');
    expect(lineRoute('furniture')).toBe('/dashboard/furniture');
    expect(lineRoute('services')).toBe('/dashboard/services');
  });

  it('offers the quick add of the first line', () => {
    expect(quickAdd([{ key: 'stone', noun: 'listing' }, { key: 'machinery', noun: 'machine' }])).toEqual({ label: 'Add listing', route: '/dashboard/listings/new' });
    expect(quickAdd([{ key: 'machinery', noun: 'machine' }])).toEqual({ label: 'Add machine', route: '/dashboard/machinery/new' });
    expect(quickAdd([{ key: 'services', noun: 'service' }])).toEqual({ label: 'Your services', route: '/dashboard/services' });
    expect(quickAdd([])).toBeNull();
  });

  it('words a line row', () => {
    expect(lineRowText({ key: 'stone', label: 'Stone', noun: 'listing', termsAccepted: true })).toEqual({ title: 'Stone listings', subtitle: 'Add and manage your listings' });
    expect(lineRowText({ key: 'machinery', label: 'Machinery', noun: 'machine', termsAccepted: false }).subtitle).toBe('Accept the terms to start listing');
    expect(lineRowText({ key: 'services', label: 'Services', noun: 'service', termsAccepted: true }).subtitle).toBe('Provider profile, portfolio and bookings');
  });
});
