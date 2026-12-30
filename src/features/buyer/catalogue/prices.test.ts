import { cityList, dateLabel, formatRs, groupDigits, listingCount, monthLabel, monthOfKey, rangeLabel, rs, typicalPriceLine, typicalPriceNote } from './prices';

describe('price text', () => {
  it('groups thousands without Intl', () => {
    expect(groupDigits(950)).toBe('950');
    expect(groupDigits(1350)).toBe('1,350');
    expect(groupDigits(1234567.4)).toBe('1,234,567');
    expect(rs(null)).toBe('—');
    expect(rs(2050)).toBe('Rs 2,050');
  });

  it('prints ranges like the site', () => {
    expect(formatRs(null)).toBeNull();
    expect(formatRs({ min: 90, max: 460 })).toBe('Rs 90–460');
    expect(formatRs({ min: 1350, max: 1350 })).toBe('Rs 1,350');
    expect(rangeLabel({ min: 650, max: 1200 })).toBe('Rs 650–1,200/sq ft');
    expect(rangeLabel({ min: 650, max: 650 })).toBe('Rs 650/sq ft');
    expect(rangeLabel(null)).toBeNull();
  });

  it('headline = the typical range, "From" when wider than 4×', () => {
    expect(typicalPriceLine(null)).toBeNull();
    expect(typicalPriceLine({ min: 120, max: 460, rawMin: 105, rawMax: 2050, count: 21 })).toBe('Rs 120–460/sq ft');
    expect(typicalPriceLine({ min: 100, max: 400, rawMin: 100, rawMax: 400, count: 3 })).toBe('Rs 100–400/sq ft'); // exactly 4× is still a range
    expect(typicalPriceLine({ min: 105, max: 460, rawMin: 105, rawMax: 2050, count: 21 })).toBe('From Rs 105/sq ft');
    expect(typicalPriceLine({ min: 300, max: 300, rawMin: 300, rawMax: 300, count: 1 })).toBe('Rs 300/sq ft');
  });

  it('note mentions trimmed ranges and premium grades only when true', () => {
    expect(typicalPriceNote(null)).toBeNull();
    expect(typicalPriceNote({ min: 100, max: 400, rawMin: 100, rawMax: 400, count: 3 })).toBeNull();
    expect(typicalPriceNote({ min: 100, max: 400, rawMin: 100, rawMax: 400, count: 6 })).toBe('Most slabs are in this range');
    expect(typicalPriceNote({ min: 105, max: 460, rawMin: 105, rawMax: 2050, count: 21 })).toBe('Most slabs are in this range · premium grades up to Rs 2,050');
  });

  it('lists cities and counts', () => {
    expect(cityList([])).toBe('');
    expect(cityList(['Islamabad'])).toBe('Islamabad');
    expect(cityList(['Islamabad', 'Rawalpindi'])).toBe('Islamabad & Rawalpindi');
    expect(cityList(['Islamabad', 'Rawalpindi', 'Hattar', 'Taxila'])).toBe('Islamabad, Rawalpindi & 2 more');
    expect(listingCount(1)).toBe('1 listing');
    expect(listingCount(1204)).toBe('1,204 listings');
  });
});

describe('dates in Pakistan time', () => {
  it('uses UTC+5 whatever the device zone', () => {
    expect(monthLabel('2026-11-30T18:59:59Z')).toBe('November 2026');
    expect(monthLabel('2026-11-30T19:00:00Z')).toBe('December 2026'); // midnight 1 Dec in Pakistan
    expect(monthLabel('2026-12-31T20:00:00Z')).toBe('January 2027');
    expect(dateLabel('2026-12-15T10:10:53.988Z')).toBe('15 December 2026');
    expect(dateLabel('2026-12-15T21:00:00Z')).toBe('16 December 2026');
  });

  it('survives junk', () => {
    expect(monthLabel(null)).toBeNull();
    expect(dateLabel('not a date')).toBeNull();
    expect(monthOfKey('2026-11')).toBe('November 2026');
    expect(monthOfKey('2026-13')).toBeNull();
    expect(monthOfKey(undefined)).toBeNull();
  });
});
