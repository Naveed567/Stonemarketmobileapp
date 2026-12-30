import { applySaved, isSavedIn, nextToggle, positionOf, rollbackSaved, savedIdsOf, savedToastText } from './saved-set';

const a = { id: 'a' };
const b = { id: 'b' };
const c = { id: 'c' };

describe('saved set', () => {
  it('reads ids and positions', () => {
    expect([...savedIdsOf([a, b])]).toEqual(['a', 'b']);
    expect(savedIdsOf(undefined).size).toBe(0);
    expect(positionOf([a, b], 'b')).toBe(1);
    expect(positionOf([a, b], 'c')).toBe(-1);
    expect(positionOf(undefined, 'a')).toBe(-1);
  });
  it('the loaded list decides; the detail flag only until then', () => {
    expect(isSavedIn(undefined, 'a', true)).toBe(true);
    expect(isSavedIn(undefined, 'a')).toBe(false);
    expect(isSavedIn([], 'a', true)).toBe(false);
    expect(isSavedIn([a], 'a', false)).toBe(true);
  });
  it('saving puts the listing first; unsaving removes it', () => {
    expect(applySaved([a, b], c, true)).toEqual([c, a, b]);
    expect(applySaved([a, b, c], b, false)).toEqual([a, c]);
    expect(applySaved(undefined, a, true)).toEqual([a]);
  });
  it('is idempotent and never mutates', () => {
    const list = [a, b];
    expect(applySaved(list, b, true)).toEqual([a, b]);
    expect(applySaved(list, c, false)).toEqual([a, b]);
    expect(list).toEqual([a, b]);
    expect(applySaved(list, b, true)).not.toBe(list);
  });
  it('a refused save disappears again', () => {
    const before = [a, b];
    const index = positionOf(before, c.id);
    const optimistic = applySaved(before, c, true);
    expect(rollbackSaved(optimistic, c, index)).toEqual(before);
  });
  it('a refused unsave returns to its place', () => {
    const before = [a, b, c];
    const index = positionOf(before, b.id);
    const optimistic = applySaved(before, b, false);
    expect(rollbackSaved(optimistic, b, index)).toEqual(before);
  });
  it('rollback keeps changes made meanwhile', () => {
    const before = [a, b];
    const index = positionOf(before, b.id);
    let list = applySaved(before, b, false); // optimistic unsave of b
    list = applySaved(list, c, true); // another save lands
    expect(rollbackSaved(list, b, index)).toEqual([c, b, a]);
    // a re-save of something that was already saved keeps it saved when the request fails
    expect(rollbackSaved([a, b], b, 1)).toEqual([a, b]);
  });
  it('guests are asked to sign in', () => {
    expect(nextToggle(false, false)).toEqual({ saved: true, allowed: false });
    expect(nextToggle(true, false)).toEqual({ saved: true, allowed: true });
    expect(nextToggle(true, true)).toEqual({ saved: false, allowed: true });
  });
  it('toast text is the buyer site’s', () => {
    expect(savedToastText(true)).toBe('Saved to your list');
    expect(savedToastText(false)).toBe('Removed from saved');
  });
});
