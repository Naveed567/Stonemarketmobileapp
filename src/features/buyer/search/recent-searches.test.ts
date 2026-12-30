import { RECENT_LIMIT, addRecent, matchingRecent, parseRecent, removeRecent, serializeRecent } from './recent-searches';

describe('recent searches', () => {
  it('adds on top, trims and ignores one-letter terms', () => {
    expect(addRecent([], '  Ziarat   White ')).toEqual(['Ziarat White']);
    expect(addRecent(['onyx'], 'a')).toEqual(['onyx']);
    expect(addRecent(['onyx'], '   ')).toEqual(['onyx']);
  });

  it('a repeat moves up instead of duplicating (case-insensitive)', () => {
    expect(addRecent(['granite', 'Onyx', 'marble'], 'onyx')).toEqual(['onyx', 'granite', 'marble']);
  });

  it('keeps the newest eight', () => {
    const many = Array.from({ length: 12 }, (_, i) => `term ${i}`).reduce<string[]>((list, t) => addRecent(list, t), []);
    expect(many).toHaveLength(RECENT_LIMIT);
    expect(many[0]).toBe('term 11');
    expect(many[RECENT_LIMIT - 1]).toBe('term 4');
  });

  it('removes one', () => {
    expect(removeRecent(['granite', 'Onyx'], 'onyx')).toEqual(['granite']);
  });

  it('round-trips storage and survives rubbish', () => {
    const list = ['black galaxy', 'onyx'];
    expect(parseRecent(serializeRecent(list))).toEqual(list);
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["ok", 5, "", "OK", "x", "second"]')).toEqual(['ok', 'second']);
  });

  it('filters by what is typed', () => {
    const list = ['black galaxy', 'onyx', 'black granite'];
    expect(matchingRecent(list, '')).toEqual(list);
    expect(matchingRecent(list, 'BLACK')).toEqual(['black galaxy', 'black granite']);
    expect(matchingRecent(list, 'onyx')).toEqual([]);
  });
});
