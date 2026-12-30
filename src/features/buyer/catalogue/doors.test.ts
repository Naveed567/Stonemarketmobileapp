import { MORE_DOORS, TOOL_DOORS, calculatorPath, linkTarget, sectionDoors } from './doors';

describe('home doors', () => {
  it('always offers categories, the rate list and the calculator', () => {
    expect(TOOL_DOORS.map((d) => d.path)).toEqual(['/categories', '/rate-list', '/calculator']);
    expect(MORE_DOORS.map((d) => d.path)).toEqual(['/reels', '/reviews']);
  });

  it('shows a section only while it is visible', () => {
    expect(sectionDoors(null)).toEqual([]);
    expect(sectionDoors({ furniture: false, machinery: false, supplies: false, blocks: false, services: false })).toEqual([]);
    expect(sectionDoors({ furniture: true, machinery: true, supplies: false, blocks: false, services: false }).map((d) => d.path)).toEqual(['/furniture', '/machinery']);
    expect(sectionDoors({ furniture: true, machinery: true, supplies: true, blocks: true, services: true }).map((d) => d.key)).toEqual(['furniture', 'machinery', 'supplies', 'blocks', 'services']);
  });

  it('never says dealer', () => {
    expect(JSON.stringify([TOOL_DOORS, sectionDoors({ furniture: true, machinery: true, supplies: true, blocks: true, services: true })])).not.toMatch(/dealer/i);
  });

  it('builds the calculator path', () => {
    expect(calculatorPath()).toBe('/calculator');
    expect(calculatorPath('SM 12')).toBe('/calculator?stone=SM%2012');
  });
});

describe('linkTarget', () => {
  it('opens app screens for site paths that have one', () => {
    expect(linkTarget('/rate-list')).toEqual({ kind: 'app', path: '/rate-list' });
    expect(linkTarget('/contact')).toEqual({ kind: 'app', path: '/help' });
    expect(linkTarget('/marble')).toEqual({ kind: 'app', path: '/categories/marble' });
    expect(linkTarget('https://stonemarket.pk/calculator')).toEqual({ kind: 'app', path: '/calculator' });
  });

  it('sends WhatsApp links to the desk', () => {
    expect(linkTarget('https://wa.me/920000000000')).toEqual({ kind: 'whatsapp' });
  });

  it('opens everything else on the web', () => {
    expect(linkTarget('/guarantee')).toEqual({ kind: 'web', url: '/guarantee' });
    expect(linkTarget('https://example.com/x')).toEqual({ kind: 'web', url: 'https://example.com/x' });
  });

  it('ignores what is not a link', () => {
    expect(linkTarget('')).toBeNull();
    expect(linkTarget('javascript:alert(1)')).toBeNull();
    expect(linkTarget('http://example.com')).toBeNull();
  });
});
