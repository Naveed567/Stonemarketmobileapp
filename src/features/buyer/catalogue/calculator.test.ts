import {
  daysSince,
  emptyQuick,
  estimateRef,
  freshness,
  groupLabel,
  groupRate,
  groupRateText,
  listingRate,
  newGroup,
  preselected,
  quickAskText,
  quickResult,
  rupees,
  sheetShareText,
  sheetSummary,
  stoneOptionNote,
  stonesByCategory,
  type CalcListing,
} from './calculator';

const NOW = Date.UTC(2026, 11, 20, 8);
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

const listing = (over: Partial<CalcListing> = {}): CalcListing => ({
  id: 'a',
  refNumber: 'SM-1001',
  stoneName: 'Ziarat White',
  stoneCategory: 'marble',
  city: 'Lahore',
  priceAmount: 450,
  priceUnit: 'per_sqft',
  priceType: 'fixed',
  updatedAt: daysAgo(2),
  ...over,
});

describe('rates and labels', () => {
  it('reads a per-sq-ft rate only', () => {
    expect(listingRate(listing())).toBe(450);
    expect(listingRate(listing({ priceType: 'on_request' }))).toBeNull();
    expect(listingRate(listing({ priceUnit: 'per_ton' }))).toBeNull();
    expect(listingRate(null)).toBeNull();
  });

  it('words the picker line like the buyer site', () => {
    expect(stoneOptionNote(listing({ priceAmount: 1450 }))).toBe('Rs 1,450/sq ft · Lahore');
    expect(stoneOptionNote(listing({ priceAmount: null }))).toBe('Price on request · Lahore');
    expect(rupees(148500.4)).toBe('Rs 148,500');
  });

  it('groups stones by category in API order', () => {
    const groups = stonesByCategory([listing(), listing({ id: 'b', stoneCategory: 'sintered_stone' }), listing({ id: 'c' })]);
    expect(groups.map((g) => [g.label, g.listings.map((l) => l.id)])).toEqual([
      ['Marble', ['a', 'c']],
      ['Sintered stone', ['b']],
    ]);
  });

  it('preselects by reference number', () => {
    expect(preselected([listing()], 'SM-1001')?.id).toBe('a');
    expect(preselected([listing()], 'SM-9')).toBeNull();
    expect(preselected([listing()], undefined)).toBeNull();
  });
});

describe('freshness', () => {
  it('counts whole days from the given clock', () => {
    expect(daysSince(daysAgo(3), NOW)).toBe(3);
  });

  it('follows the 14 / 30 day rule', () => {
    expect(freshness(listing({ updatedAt: daysAgo(0) }), NOW)).toEqual({ tone: 'fresh', label: 'updated today' });
    expect(freshness(listing({ updatedAt: daysAgo(1) }), NOW)?.label).toBe('updated 1 day ago');
    expect(freshness(listing({ updatedAt: daysAgo(20) }), NOW)).toEqual({ tone: 'stale', label: 'rate may have changed · updated 20 days ago' });
    expect(freshness(listing({ updatedAt: daysAgo(45) }), NOW)).toEqual({ tone: 'unconfirmed', label: 'rate to be confirmed (updated 45 days ago)' });
    expect(freshness(null, NOW)).toBeNull();
  });
});

describe('quick estimate', () => {
  it('adds rooms and wastage', () => {
    const state = { ...emptyQuick(), rooms: [{ l: '20', w: '15' }, { l: '10', w: '' }] };
    const r = quickResult(state, listing());
    expect(r.baseSqft).toBe(300);
    expect(r.totalSqft).toBeCloseTo(330);
    expect(r.cost).toBeCloseTo(148500);
  });

  it('converts a plot: marla × 225 × floors × 78%', () => {
    const r = quickResult({ ...emptyQuick(), mode: 'plot', plotValue: '1', plotUnit: 'kanal', floors: '2', wastage: '0' }, null);
    expect(r.baseSqft).toBeCloseTo(20 * 225 * 2 * 0.78);
    expect(r.cost).toBeNull();
  });

  it('has no cost for a stone priced on request', () => {
    expect(quickResult({ ...emptyQuick(), rooms: [{ l: '10', w: '10' }] }, listing({ priceType: 'on_request' })).cost).toBeNull();
  });

  it('writes the WhatsApp message of the site', () => {
    expect(quickAskText(329.6, listing())).toBe('Salam! Mujhe takreeban 330 sq ft Ziarat White (SM-1001) chahiye. Rate aur availability confirm kar dein.');
  });
});

describe('measurement sheet', () => {
  const a = listing();
  const old = listing({ id: 'old', stoneName: 'Black Galaxy', updatedAt: daysAgo(40), priceAmount: 900 });
  const byId = (rows: CalcListing[]) => (g: { stoneId: string | null }) => rows.find((l) => l.id === g.stoneId);

  it('labels sections', () => {
    expect(groupLabel({ name: 'Stairs', customName: '' })).toBe('Stairs');
    expect(groupLabel({ name: 'Other', customName: ' Porch ' })).toBe('Porch');
    expect(groupLabel({ name: 'Other', customName: '' })).toBe('Other');
  });

  it('uses the typed rate over the listing rate', () => {
    expect(groupRate({ rate: null }, a)).toBe(450);
    expect(groupRate({ rate: '500' }, a)).toBe(500);
    expect(groupRate({ rate: '' }, a)).toBeNull();
    expect(groupRateText({ rate: null }, a)).toBe('450');
    expect(groupRateText({ rate: null }, null)).toBe('');
  });

  it('totals per stone and leaves old listing rates out of the rupees', () => {
    const groups = [
      { ...newGroup('1'), stoneId: 'a', text: '36 x 9 = 4\nnonsense' },
      { ...newGroup('2'), stoneId: 'a', unit: 'ft' as const, text: '12 x 10' },
      { ...newGroup('3'), stoneId: 'old', unit: 'ft' as const, text: '10 x 10' },
      { ...newGroup('4'), text: '' },
    ];
    const s = sheetSummary(groups, byId([a, old]), NOW);
    expect(s.rows.map((r) => r.key)).toEqual(['a', 'old']);
    expect(s.rows[0]!.sqft).toBeCloseTo(129);
    expect(s.rows[0]!.amount).toBeCloseTo(129 * 450);
    expect(s.rows[1]!.unconfirmed).toBe(true);
    expect(s.grandSqft).toBeCloseTo(229);
    expect(s.grandPkr).toBeCloseTo(129 * 450);
    expect(s.hasUnconfirmed).toBe(true);
  });

  it('counts a custom rate on an old listing', () => {
    const s = sheetSummary([{ ...newGroup('1'), stoneId: 'old', rate: '1000', unit: 'ft', text: '10 x 10' }], byId([old]), NOW);
    expect(s.grandPkr).toBe(100_000);
    expect(s.hasUnconfirmed).toBe(false);
  });

  it('writes the share message', () => {
    const s = sheetSummary(
      [
        { ...newGroup('1'), stoneId: 'a', unit: 'ft', text: '10 x 10' },
        { ...newGroup('2'), unit: 'ft', text: '5 x 4' },
      ],
      byId([a]),
      NOW,
    );
    expect(sheetShareText(s, 'EST-2026-1234')).toBe(
      ['Salam! StoneMarket calculator se estimate (EST-2026-1234):', 'Ziarat White: 100.0 sq ft @ Rs 450 = Rs 45,000', 'No stone selected: 20.0 sq ft (rate confirm karni hai)', 'Total: 120.0 sq ft — Rs 45,000', 'Rates confirm kar ke bata dein.'].join(
        '\n',
      ),
    );
  });

  it('builds an estimate reference from the given clock', () => {
    expect(estimateRef(NOW, 0)).toBe('EST-2026-1000');
    expect(estimateRef(NOW, 0.99999)).toBe('EST-2026-9999');
  });
});
