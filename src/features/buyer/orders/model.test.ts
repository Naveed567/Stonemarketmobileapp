import {
  agreedPriceLabel,
  exitNote,
  historyTimeline,
  isOrderExit,
  mergeOrders,
  money,
  orderRowLabel,
  orderStatusLabel,
  orderStatusMeta,
  orderSubtitle,
  orderTitle,
  parseOrderVertical,
  paymentLines,
  pipelineProgress,
  pipelineSteps,
  safeProofUrl,
  showsRefundNote,
} from './model';
import type { BuyerOrder } from './types';

const order = (over: Partial<BuyerOrder> = {}): BuyerOrder => ({
  id: '6b211242a9009249e38fedf7',
  inquiryId: '6b211242a9009249e38fedf0',
  listing: { id: 'l1', title: 'Ziarat White Marble Slabs', stoneName: 'Ziarat White', city: 'Lahore' },
  status: 'advance_received',
  agreedPriceAmount: 450,
  agreedPriceUnit: 'per_sqft',
  quantityDescription: '1200 sq ft',
  deliveryAddress: 'House 12, Rawalpindi',
  deliveryNotes: null,
  advanceAmount: 270000,
  advanceStatus: 'received',
  balanceAmount: 270000,
  balanceStatus: 'pending',
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-12T08:00:00.000Z',
  statusHistory: [
    { id: 'h1', orderId: 'o', status: 'new', note: 'Order created by admin', at: '2026-12-10T08:00:00.000Z' },
    { id: 'h2', orderId: 'o', status: 'confirmed', note: null, at: '2026-12-11T08:00:00.000Z' },
    { id: 'h3', orderId: 'o', status: 'advance_received', note: 'Advance by bank transfer', at: '2026-12-12T08:00:00.000Z' },
  ],
  seller: { label: 'Verified seller — Lahore' },
  ...over,
});

describe('order status', () => {
  it('uses the buyer site labels', () => {
    expect(orderStatusLabel('new')).toBe('Order placed');
    expect(orderStatusLabel('settled')).toBe('Completed');
    expect(orderStatusLabel('sent_to_seller')).toBe('Sent to seller');
  });

  it('never says dealer', () => {
    for (const s of ['new', 'confirmed', 'advance_received', 'sent_to_seller', 'in_delivery', 'delivered', 'settled', 'cancelled', 'disputed']) expect(orderStatusLabel(s).toLowerCase()).not.toContain('dealer');
  });

  it('reads an unknown status as its own words, neutral', () => {
    expect(orderStatusMeta('on_hold')).toEqual({ label: 'On hold', tone: 'neutral' });
    expect(orderStatusMeta(null)).toEqual({ label: 'In progress', tone: 'neutral' });
  });

  it('gives tones', () => {
    expect(orderStatusMeta('delivered').tone).toBe('success');
    expect(orderStatusMeta('disputed').tone).toBe('danger');
    expect(orderStatusMeta('cancelled').tone).toBe('neutral');
  });

  it('knows the exits', () => {
    expect(isOrderExit('cancelled')).toBe(true);
    expect(isOrderExit('disputed')).toBe(true);
    expect(isOrderExit('delivered')).toBe(false);
    expect(exitNote('cancelled')).toBe('Cancelled — our team will contact you');
    expect(exitNote('confirmed')).toBeNull();
  });
});

describe('pipeline', () => {
  it('marks done, current and to-do steps', () => {
    const steps = pipelineSteps('advance_received');
    expect(steps?.map((s) => s.state)).toEqual(['done', 'done', 'current', 'todo', 'todo', 'todo', 'todo']);
    expect(steps?.[2]?.label).toBe('Advance received');
  });

  it('shows a completed order as all done', () => {
    expect(pipelineSteps('settled')?.every((s) => s.state === 'done')).toBe(true);
  });

  it('has no tracker for exits and unknown statuses', () => {
    expect(pipelineSteps('cancelled')).toBeNull();
    expect(pipelineSteps('on_hold')).toBeNull();
    expect(pipelineProgress('disputed')).toBeNull();
  });

  it('counts the step', () => {
    expect(pipelineProgress('new')).toEqual({ step: 1, of: 7 });
    expect(pipelineProgress('settled')).toEqual({ step: 7, of: 7 });
  });
});

describe('money and titles', () => {
  it('formats amounts without a locale', () => {
    expect(money(270000)).toBe('Rs 270,000');
    expect(money(0)).toBe('Rs 0');
    expect(money(null)).toBe('—');
  });

  it('formats the agreed price with the shared unit text', () => {
    expect(agreedPriceLabel(order())).toBe('Rs 450/sq ft');
    expect(agreedPriceLabel(order({ agreedPriceAmount: 18000, agreedPriceUnit: 'per_piece' }))).toBe('Rs 18,000/piece');
    expect(agreedPriceLabel(order({ agreedPriceAmount: 950, agreedPriceUnit: null }))).toBe('Rs 950');
    expect(agreedPriceLabel(order({ agreedPriceAmount: null }))).toBe('To be confirmed');
  });

  it('titles an order by its stone, then its listing', () => {
    expect(orderTitle(order())).toBe('Ziarat White');
    expect(orderSubtitle(order())).toBe('Ziarat White Marble Slabs');
    expect(orderTitle(order({ listing: { id: 'l', title: 'Marble Console', stoneName: '', city: 'Karachi' } }))).toBe('Marble Console');
    expect(orderSubtitle(order({ listing: { id: 'l', title: 'Marble Console', stoneName: '', city: 'Karachi' } }))).toBeNull();
    expect(orderTitle(order({ listing: null }))).toBe('Order');
  });

  it('lists the two payments', () => {
    expect(paymentLines(order())).toEqual([
      { key: 'advance', label: 'Advance', amount: 'Rs 270,000', received: true, statusLabel: 'Received' },
      { key: 'balance', label: 'Balance (on dispatch)', amount: 'Rs 270,000', received: false, statusLabel: 'Pending' },
    ]);
    expect(paymentLines(order({ advanceAmount: null, advanceStatus: null }))[0]).toMatchObject({ amount: '—', statusLabel: 'Pending' });
  });
});

describe('history timeline', () => {
  it('is newest first and hides the internal first note', () => {
    const timeline = historyTimeline(order().statusHistory);
    expect(timeline.map((e) => e.label)).toEqual(['Advance received', 'Confirmed', 'Order placed']);
    expect(timeline.map((e) => e.latest)).toEqual([true, false, false]);
    expect(timeline[0]?.note).toBe('Advance by bank transfer');
    expect(timeline[2]?.note).toBeNull();
  });

  it('does not depend on the order the API sends', () => {
    const reversed = [...order().statusHistory].reverse();
    expect(historyTimeline(reversed).map((e) => e.key)).toEqual(['h3', 'h2', 'h1']);
  });

  it('survives missing history', () => {
    expect(historyTimeline(null)).toEqual([]);
  });
});

describe('lists and params', () => {
  it('merges stone and furniture, newest activity first', () => {
    const rows = mergeOrders(
      [order({ id: 'a', updatedAt: '2026-12-12T08:00:00.000Z' }), order({ id: 'b', updatedAt: '2026-12-14T08:00:00.000Z' })],
      [order({ id: 'c', vertical: 'furniture', updatedAt: '2026-12-13T08:00:00.000Z' })],
    );
    expect(rows.map((r) => r.key)).toEqual(['stone:b', 'furniture:c', 'stone:a']);
    expect(mergeOrders(undefined, null)).toEqual([]);
  });

  it('reads the vertical parameter', () => {
    expect(parseOrderVertical('furniture')).toBe('furniture');
    expect(parseOrderVertical(['furniture', 'x'])).toBe('furniture');
    expect(parseOrderVertical('blocks')).toBe('stone');
    expect(parseOrderVertical(undefined)).toBe('stone');
  });

  it('shows the refund line only while a refund is possible', () => {
    expect(showsRefundNote('confirmed')).toBe(true);
    expect(showsRefundNote('advance_received')).toBe(true);
    expect(showsRefundNote('sent_to_seller')).toBe(false);
  });

  it('opens only http links as dispatch proof', () => {
    expect(safeProofUrl('https://cdn.example/proof.jpg')).toBe('https://cdn.example/proof.jpg');
    expect(safeProofUrl('javascript:alert(1)')).toBeNull();
    expect(safeProofUrl(null)).toBeNull();
  });

  it('labels a row for screen readers', () => {
    expect(orderRowLabel({ key: 'furniture:x', vertical: 'furniture', order: order() })).toBe('Furniture order, Ziarat White, Advance received, Rs 450/sq ft');
  });
});
