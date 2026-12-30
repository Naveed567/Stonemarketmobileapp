import { LINE_TERMS } from '@shared/seller-schema';
import { missingAnswers } from '@shared/seller-schema/onboarding';

import { sellerRoutes } from '../routes';
import {
  approvedOf,
  emailRow,
  firstRequestProblem,
  lineHome,
  lineKeyOf,
  lineRows,
  passwordRow,
  pendingOf,
  requestBody,
  requestLabel,
  requestProblems,
  rowsWith,
  shortTitle,
  togglePicked,
  withAnswer,
} from './model';

const profile = {
  verticals: ['STONE', 'MACHINERY'],
  requestedVerticals: ['STONE', 'MACHINERY', 'SUPPLIES'],
  lineTerms: [{ line: 'MACHINERY', version: LINE_TERMS.MACHINERY.version, acceptedAt: '2026-10-01T00:00:00.000Z' }],
};
const DECLARABLE = ['STONE', 'BLOCKS', 'MACHINERY', 'SERVICES', 'SUPPLIES'] as const;

describe('product lines', () => {
  it('splits approved, waiting and available lines', () => {
    const rows = lineRows(profile, DECLARABLE);
    expect(rows.map((r) => [r.line, r.status])).toEqual([
      ['STONE', 'approved'],
      ['MACHINERY', 'approved'],
      ['BLOCKS', 'available'],
      ['SERVICES', 'available'],
      ['SUPPLIES', 'pending'],
    ]);
    expect(rowsWith(rows, 'available').map((r) => r.short)).toEqual(['Blocks', 'Services']);
  });

  it('keeps an approved line that the country can no longer declare, and hides undeclarable new ones', () => {
    const rows = lineRows(profile, ['MACHINERY']);
    expect(rows.map((r) => r.line)).toEqual(['STONE', 'MACHINERY', 'SUPPLIES']);
  });

  it('reads a legacy profile (no lines stored) as Stone, and IMPORT as Blocks', () => {
    expect(approvedOf({ verticals: [] })).toEqual(['STONE']);
    expect(approvedOf({ verticals: ['IMPORT'] })).toEqual(['BLOCKS']);
    expect(pendingOf({ verticals: ['STONE'], requestedVerticals: [] })).toEqual([]);
    expect(approvedOf(null)).toEqual([]);
    expect(lineRows(null, [])).toEqual([]);
  });

  it('asks for the current terms of an approved line only', () => {
    const byLine = (p: typeof profile) => Object.fromEntries(lineRows(p, DECLARABLE).map((r) => [r.line, r.termsDue]));
    expect(byLine(profile)).toEqual({ STONE: false, MACHINERY: false, BLOCKS: false, SERVICES: false, SUPPLIES: false });
    expect(byLine({ ...profile, lineTerms: [{ line: 'MACHINERY', version: 'an-old-version', acceptedAt: '2026-01-01T00:00:00.000Z' }] }).MACHINERY).toBe(true);
    expect(byLine({ ...profile, lineTerms: [] }).MACHINERY).toBe(true);
    expect(lineRows(profile, DECLARABLE).find((r) => r.line === 'STONE')!.termsLine).toBeNull();
  });

  it('ticks and unticks', () => {
    expect(togglePicked([], 'BLOCKS')).toEqual(['BLOCKS']);
    expect(togglePicked(['BLOCKS', 'SERVICES'], 'BLOCKS')).toEqual(['SERVICES']);
  });

  it('stores an answer and drops an emptied one', () => {
    const a = withAnswer({}, 'MACHINERY', 'condition', 'both');
    expect(a).toEqual({ MACHINERY: { condition: 'both' } });
    expect(withAnswer(a, 'MACHINERY', 'brands', 'Breton')).toEqual({ MACHINERY: { condition: 'both', brands: 'Breton' } });
    expect(withAnswer(a, 'MACHINERY', 'condition', null)).toEqual({ MACHINERY: {} });
    expect(withAnswer({ STONE: { productTypes: ['slabs'] } }, 'STONE', 'productTypes', [])).toEqual({ STONE: {} });
  });

  it('flags the required questions of ticked lines, in the API wording', () => {
    expect(requestProblems(['BLOCKS', 'SUPPLIES'], { SUPPLIES: { brandRole: 'distributor' } })).toEqual({ BLOCKS: { direction: 'Choose one' } });
    expect(requestProblems(['STONE'], {})).toEqual({ STONE: { productTypes: 'Choose at least one' } });
    expect(requestProblems(['BLOCKS'], { BLOCKS: { direction: 'sideways' } })).toEqual({ BLOCKS: { direction: 'Choose one' } });
    expect(firstRequestProblem(['BLOCKS'], {})).toBe('Blocks: Which way do your blocks go?');
    expect(firstRequestProblem(['BLOCKS'], { BLOCKS: { direction: 'export' } })).toBeNull();
    expect(firstRequestProblem([], {})).toBeNull();
  });

  it('sends every known line plus the new ones, with the new answers only', () => {
    const body = requestBody(profile, ['BLOCKS'], { BLOCKS: { direction: 'export', nonsense: 'x' }, SERVICES: { serviceType: 'left over from an unticked line' } });
    expect(body).toEqual({ lines: ['STONE', 'MACHINERY', 'SUPPLIES', 'BLOCKS'], answers: { BLOCKS: { direction: 'export' } } });
    // what the API checks for a line asked for now
    expect(missingAnswers('BLOCKS', body.answers.BLOCKS)).toEqual([]);
  });

  it('never re-sends answers for a line the profile already has', () => {
    expect(requestBody(profile, ['MACHINERY', 'SUPPLIES'], { MACHINERY: { condition: 'new' } })).toEqual({ lines: ['STONE', 'MACHINERY', 'SUPPLIES'], answers: {} });
  });

  it('names the button and the lines', () => {
    expect(requestLabel(1)).toBe('Request this line');
    expect(requestLabel(2)).toBe('Request these 2 lines');
    expect(shortTitle('STONE')).toBe('Stone');
    expect(shortTitle('SERVICES')).toBe('Services');
  });

  it('maps a line to its app section', () => {
    expect(lineKeyOf('SUPPLIES')).toBe('supplies');
    expect(lineHome('stone')).toBe(sellerRoutes.listings);
    expect(lineHome('services')).toBe(sellerRoutes.services);
    expect(lineHome('machinery')).toBe('/dashboard/machinery');
    expect(lineHome('furniture')).toBe('/dashboard/furniture');
  });
});

describe('security hub', () => {
  it('words the password row by whether one exists', () => {
    expect(passwordRow(true).title).toBe('Change password');
    expect(passwordRow(false).title).toBe('Set a password');
  });

  it('words the email row', () => {
    expect(emailRow('a@example.com')).toEqual({ title: 'Change email', value: 'a@example.com' });
    expect(emailRow(null)).toEqual({ title: 'Add an email', value: 'Not added' });
  });
});
