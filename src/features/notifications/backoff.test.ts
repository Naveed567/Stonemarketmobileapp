import { BACKOFF_MAX_MS, backoffDelay, backoffStep } from './backoff';

describe('notification stream backoff', () => {
  it('doubles from one second and stops at the cap', () => {
    expect([0, 1, 2, 3, 4].map(backoffStep)).toEqual([1000, 2000, 4000, 8000, 16000]);
    expect(backoffStep(6)).toBe(BACKOFF_MAX_MS);
    expect(backoffStep(500)).toBe(BACKOFF_MAX_MS);
  });

  it('treats junk attempts as the first retry', () => {
    expect(backoffStep(-3)).toBe(1000);
    expect(backoffStep(Number.NaN)).toBe(1000);
    expect(backoffStep(1.9)).toBe(2000);
  });

  it('jitters between half the step and the whole step', () => {
    expect(backoffDelay(2, () => 0)).toBe(2000);
    expect(backoffDelay(2, () => 1)).toBe(4000);
    expect(backoffDelay(2, () => 0.5)).toBe(3000);
    // a broken random source cannot push the delay out of range
    expect(backoffDelay(0, () => 7)).toBe(1000);
    expect(backoffDelay(0, () => -7)).toBe(500);
  });

  it('never exceeds the cap however long the outage', () => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const delay = backoffDelay(attempt, () => 1);
      expect(delay).toBeLessThanOrEqual(BACKOFF_MAX_MS);
      expect(delay).toBeGreaterThan(0);
    }
  });
});
