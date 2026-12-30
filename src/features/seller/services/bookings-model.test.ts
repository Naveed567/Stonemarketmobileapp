import { BOOKING_NEXT, BOOKING_STATUSES, CONTACT_REVEALED_FROM, type BookingStatus } from '@shared/fixers-schema';

import {
  ACCEPTABLE_STATUSES,
  BOOKING_FILTERS,
  STEP_FROM,
  STEP_TARGET,
  bookingStatusMeta,
  bookingSubtitle,
  bookingTitle,
  countByBookingFilter,
  inBookingFilter,
  openBookings,
  payoutText,
  providerActions,
  quoteLines,
  railIndex,
  telUrl,
  threadOpen,
  timelineEntries,
  toAccept,
  waDigits,
} from './bookings-model';

const quoted = { labourAmount: 60000 };
const at = (status: string, over: { providerAcceptedAt?: string | null; quote?: { labourAmount?: number | null } } = {}) => ({ status, providerAcceptedAt: null, quote: quoted, ...over });

describe('provider actions per status (checked against BOOKING_NEXT)', () => {
  it.each(BOOKING_STATUSES)('%s', (status) => {
    const actions = providerActions(at(status));
    // "start" exactly where the pipeline allows assigned → in_progress
    expect(actions.includes('start')).toBe(status === 'assigned');
    if (actions.includes('start')) expect(BOOKING_NEXT[status]).toContain(STEP_TARGET.start);
    // "complete" exactly where it allows in_progress → completed
    expect(actions.includes('complete')).toBe(status === 'in_progress');
    if (actions.includes('complete')) expect(BOOKING_NEXT[status]).toContain(STEP_TARGET.complete);
    // "accept" in the statuses the controller takes it in
    expect(actions.includes('accept')).toBe((ACCEPTABLE_STATUSES as readonly string[]).includes(status));
  });

  it('each step is offered from the ONLY status the pipeline lets it happen from', () => {
    for (const step of ['start', 'complete'] as const) {
      const sources = BOOKING_STATUSES.filter((s) => BOOKING_NEXT[s].includes(STEP_TARGET[step]));
      expect(sources).toEqual([STEP_FROM[step]]);
    }
  });

  it('a provider never gets a step the pipeline keeps for StoneMarket', () => {
    const providerTargets = new Set<BookingStatus>(Object.values(STEP_TARGET));
    for (const status of BOOKING_STATUSES) {
      const offered = providerActions(at(status)).filter((a): a is 'start' | 'complete' => a !== 'accept').map((a) => STEP_TARGET[a]);
      for (const target of offered) {
        expect(providerTargets.has(target)).toBe(true);
        expect(BOOKING_NEXT[status]).toContain(target);
      }
      // never cancel, settle, dispute, confirm, assign …
      expect(offered.every((t) => t === 'in_progress' || t === 'completed')).toBe(true);
    }
  });

  it('accept needs a quote and is offered once', () => {
    expect(providerActions(at('quoted', { quote: { labourAmount: null } }))).toEqual([]);
    expect(providerActions(at('quoted'))).toEqual(['accept']);
    expect(providerActions(at('quoted', { providerAcceptedAt: '2026-12-01T00:00:00.000Z' }))).toEqual([]);
    expect(providerActions(at('assigned'))).toEqual(['accept', 'start']);
    expect(providerActions(at('assigned', { providerAcceptedAt: '2026-12-01T00:00:00.000Z' }))).toEqual(['start']);
    expect(providerActions(at('in_progress'))).toEqual(['complete']);
    for (const s of ['completed', 'settled', 'cancelled', 'disputed', 'new']) expect(providerActions(at(s))).toEqual([]);
  });

  it('the accept statuses are real pipeline statuses before work starts', () => {
    for (const s of ACCEPTABLE_STATUSES) expect(BOOKING_STATUSES).toContain(s);
    expect(ACCEPTABLE_STATUSES).not.toContain('new');
    expect(ACCEPTABLE_STATUSES).not.toContain('in_progress');
  });
});

describe('thread, labels, filters', () => {
  it('the thread closes on cancelled and settled only', () => {
    for (const s of BOOKING_STATUSES) expect(threadOpen(s)).toBe(s !== 'cancelled' && s !== 'settled');
  });

  it('every status has a label and sits in exactly one filter besides All (new is never sent to a provider)', () => {
    for (const s of BOOKING_STATUSES) {
      expect(bookingStatusMeta(s).label).not.toBe('');
      expect(inBookingFilter(s, 'all')).toBe(true);
      const homes = BOOKING_FILTERS.filter((f) => f.statuses && (f.statuses as readonly string[]).includes(s));
      expect(homes.length).toBe(s === 'new' ? 0 : 1);
    }
    expect(bookingStatusMeta('weird_state')).toEqual({ label: 'weird state', tone: 'neutral' });
  });

  it('counts', () => {
    const rows = [at('quoted'), at('assigned', { providerAcceptedAt: 'x' }), at('in_progress'), at('settled'), at('cancelled')];
    expect(countByBookingFilter(rows)).toEqual({ all: 5, offers: 1, jobs: 2, done: 1, closed: 1 });
    expect(openBookings(rows)).toBe(3);
    expect(toAccept(rows)).toBe(1);
  });

  it('rail position', () => {
    expect(railIndex('quoted')).toBe(1);
    expect(railIndex('cancelled')).toBe(-1);
    expect(railIndex('disputed')).toBe(-1);
  });
});

describe('what the provider sees', () => {
  it('quote lines: labour, materials, the fee line, the payout — nothing else', () => {
    const lines = quoteLines({ labourRate: 50, labourAmount: 60000, materialsAmount: 15000, feeMode: 'percent', feeValue: 10, feeAmount: 6000, payoutAmount: 54000 });
    expect(lines.map((l) => l.key)).toEqual(['labour', 'materials', 'fee', 'payout']);
    expect(lines[0]).toMatchObject({ label: 'Labour (Rs 50 rate)', value: 'Rs 60,000' });
    expect(lines[2]).toMatchObject({ label: 'StoneMarket fee (10% of labour)', value: '− Rs 6,000' });
    expect(lines[3]).toMatchObject({ value: 'Rs 54,000', strong: true });
    // no total / advance is ever made up from labour + materials
    const text = JSON.stringify(lines);
    expect(text).not.toContain('75,000');
    expect(text.toLowerCase()).not.toContain('advance');
    expect(text.toLowerCase()).not.toContain('total');
  });

  it('extra fields on the quote are ignored (only the provider keys are read)', () => {
    const leaky = { labourAmount: 60000, feeAmount: 6000, payoutAmount: 54000, totalAmount: 99999, advanceAmount: 33333 } as never;
    const text = JSON.stringify(quoteLines(leaky));
    expect(text).not.toContain('99,999');
    expect(text).not.toContain('33,333');
  });

  it('before the quote there is nothing; a fee not agreed yet says so', () => {
    expect(quoteLines({ labourAmount: null })).toEqual([]);
    expect(payoutText({ labourAmount: null, payoutAmount: null })).toBeNull();
    const lines = quoteLines({ labourAmount: 60000, feeAmount: null, payoutAmount: 60000 });
    expect(lines.map((l) => l.key)).toEqual(['labour', 'fee', 'payout']);
    expect(lines[1]!.value).toBe('to be agreed');
    expect(payoutText({ labourAmount: 60000, payoutAmount: 54000 })).toBe('Payout Rs 54,000');
  });

  it('the payout shown is the API value, not a recomputation', () => {
    expect(quoteLines({ labourAmount: 60000, feeAmount: 6000, payoutAmount: 50000 }).at(-1)!.value).toBe('Rs 50,000');
  });

  it('titles', () => {
    expect(bookingTitle({ refNumber: 'SV-1004', serviceType: 'fixing_installation', speciality: 'flooring' })).toBe('SV-1004 · Fixing & installation · Flooring');
    expect(bookingTitle({ refNumber: null, serviceType: 'transport_crane', speciality: null })).toBe('Transport & crane');
    expect(bookingSubtitle({ city: 'Lahore', areaSqft: 1200, stoneText: 'Ziarat White', preferredDate: '2027-01-05T06:00:00.000Z', startDate: null })).toBe('Lahore · 1200 sq ft · Ziarat White · 5 Jan 2027');
    expect(bookingSubtitle({ city: 'Lahore', areaSqft: null, stoneText: null, preferredDate: null, startDate: null })).toBe('Lahore');
  });

  it('timeline keeps the history order and the notes', () => {
    const entries = timelineEntries([
      { status: 'quoted', note: null, at: '2026-12-01T10:00:00.000Z' },
      { status: 'quoted', note: 'Provider accepted the quote', at: '2026-12-01T11:00:00.000Z' },
    ]);
    expect(entries.map((e) => e.title)).toEqual(['Quoted', 'Quoted']);
    expect(entries[1]!.note).toBe('Provider accepted the quote');
    expect(new Set(entries.map((e) => e.key)).size).toBe(2);
  });

  it('contact reveal statuses in the schema are the ones with a job (documentation check)', () => {
    // The app shows the buyer block only when the API sends `buyer`; this pins the rule it relies on.
    expect(CONTACT_REVEALED_FROM).toEqual(['assigned', 'in_progress', 'completed', 'settled', 'disputed']);
  });

  it('phone links', () => {
    expect(waDigits('0300 1234567')).toBe('923001234567');
    expect(waDigits('+92 300 1234567')).toBe('923001234567');
    expect(waDigits('00923001234567')).toBe('923001234567');
    expect(telUrl('0300-1234567')).toBe('tel:03001234567');
    expect(telUrl('+92 300 1234567')).toBe('tel:+923001234567');
  });
});
