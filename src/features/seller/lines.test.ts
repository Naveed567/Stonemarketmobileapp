import { LINE_TERMS } from '@shared/seller-schema';

import { approvedVerticals, lineBlock, pendingLines, sellerLines, type LineFlagsIn, type SellerProfileLike } from './lines';

const ALL_ON: LineFlagsIn = { machinery: true, blocks: true, furniture: true, services: true, supplies: true };
const ALL_OFF: LineFlagsIn = { machinery: false, blocks: false, furniture: false, services: false, supplies: false };
const verified = (over: Partial<SellerProfileLike> = {}): SellerProfileLike => ({ verificationStatus: 'verified', verticals: ['STONE'], lineTerms: [], ...over });
const keys = (p: SellerProfileLike | null, f: LineFlagsIn) => sellerLines(p, f).map((l) => l.key);

describe('sellerLines', () => {
  it('shows nothing until the seller is verified', () => {
    expect(keys(null, ALL_ON)).toEqual([]);
    expect(keys({ verificationStatus: 'pending', verticals: ['STONE', 'MACHINERY'] }, ALL_ON)).toEqual([]);
  });

  it('a legacy row with no verticals is a stone seller', () => {
    expect(approvedVerticals({ verticals: [] })).toEqual(['STONE']);
    expect(keys(verified({ verticals: [] }), ALL_OFF)).toEqual(['stone']);
  });

  it('a line needs approval AND its flag', () => {
    const p = verified({ verticals: ['STONE', 'MACHINERY', 'BLOCKS', 'SERVICES', 'SUPPLIES'] });
    expect(keys(p, ALL_ON)).toEqual(['stone', 'furniture', 'machinery', 'blocks', 'services', 'supplies']);
    expect(keys(p, ALL_OFF)).toEqual(['stone']);
    expect(keys(p, { ...ALL_OFF, machinery: true })).toEqual(['stone', 'machinery']);
    expect(keys(verified({ verticals: ['STONE'] }), ALL_ON)).toEqual(['stone', 'furniture']);
  });

  it('furniture is for every verified seller while its flag is on, even without stone', () => {
    expect(keys(verified({ verticals: ['MACHINERY'] }), ALL_ON)).toEqual(['furniture', 'machinery']);
    expect(keys(verified({ verticals: ['SERVICES'] }), { ...ALL_OFF, services: true })).toEqual(['services']);
  });

  it('reads the legacy IMPORT value as blocks', () => {
    expect(keys(verified({ verticals: ['IMPORT'] }), ALL_ON)).toEqual(['furniture', 'blocks']);
  });

  it('reports whether the current line terms are accepted', () => {
    const p = verified({
      verticals: ['MACHINERY', 'BLOCKS'],
      lineTerms: [
        { line: 'MACHINERY', version: LINE_TERMS.MACHINERY.version },
        { line: 'BLOCKS', version: 'an-old-version' },
      ],
    });
    const lines = sellerLines(p, ALL_ON);
    expect(lines.find((l) => l.key === 'machinery')?.termsAccepted).toBe(true);
    expect(lines.find((l) => l.key === 'blocks')?.termsAccepted).toBe(false);
    expect(lines.find((l) => l.key === 'furniture')?.termsAccepted).toBe(true);
  });
});

describe('lineBlock', () => {
  it('names the first thing in the way', () => {
    expect(lineBlock(null, ALL_ON, 'stone')).toBe('not-verified');
    expect(lineBlock({ verificationStatus: 'pending' }, ALL_ON, 'machinery')).toBe('not-verified');
    expect(lineBlock(verified(), ALL_OFF, 'machinery')).toBe('flag-off');
    expect(lineBlock(verified(), ALL_ON, 'machinery')).toBe('not-approved');
    expect(lineBlock(verified({ verticals: ['MACHINERY'] }), ALL_ON, 'machinery')).toBe('terms');
    expect(lineBlock(verified({ verticals: ['MACHINERY'], lineTerms: [{ line: 'MACHINERY', version: LINE_TERMS.MACHINERY.version }] }), ALL_ON, 'machinery')).toBeNull();
    expect(lineBlock(verified(), ALL_ON, 'stone')).toBeNull();
    expect(lineBlock(verified({ verticals: ['MACHINERY'] }), ALL_ON, 'stone')).toBe('not-approved');
    expect(lineBlock(verified({ verticals: ['MACHINERY'] }), ALL_ON, 'furniture')).toBeNull();
    expect(lineBlock(verified(), ALL_OFF, 'furniture')).toBe('flag-off');
  });
});

describe('pendingLines', () => {
  it('lists lines asked for and not approved yet', () => {
    expect(pendingLines(verified({ verticals: ['STONE'], requestedVerticals: ['STONE', 'MACHINERY', 'IMPORT'] }))).toEqual(['MACHINERY', 'BLOCKS']);
    expect(pendingLines(verified({ verticals: ['STONE'], requestedVerticals: [] }))).toEqual([]);
    expect(pendingLines(null)).toEqual([]);
  });
});
