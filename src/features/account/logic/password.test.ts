import { PASSWORD_MAX, changedPasswordProblem, repeatPasswordProblem } from './password';

describe('changedPasswordProblem', () => {
  it('accepts a good password', () => {
    expect(changedPasswordProblem('Stone-pass-1')).toBeNull();
    expect(changedPasswordProblem('abcdefgh', 'something-else')).toBeNull();
  });
  it('needs at least 8 characters', () => {
    expect(changedPasswordProblem('')).toBe('Choose a password');
    expect(changedPasswordProblem('abc12')).toMatch(/at least 8/);
  });
  it('refuses digits only', () => {
    expect(changedPasswordProblem('1234567890')).toMatch(/letter/);
  });
  it('refuses more than the API accepts', () => {
    expect(changedPasswordProblem('a'.repeat(PASSWORD_MAX))).toBeNull();
    expect(changedPasswordProblem('a'.repeat(PASSWORD_MAX + 1))).toMatch(/128/);
  });
  it('refuses a space at either end', () => {
    expect(changedPasswordProblem(' abcdefgh')).toMatch(/space/);
    expect(changedPasswordProblem('abcdefgh ')).toMatch(/space/);
    expect(changedPasswordProblem('abcd efgh')).toBeNull();
  });
  it('must differ from the current password', () => {
    expect(changedPasswordProblem('Stone-pass-1', 'Stone-pass-1')).toMatch(/different/);
    expect(changedPasswordProblem('Stone-pass-1', null)).toBeNull();
  });
});

describe('repeatPasswordProblem', () => {
  it('compares exactly', () => {
    expect(repeatPasswordProblem('abcdefgh', 'abcdefgh')).toBeNull();
    expect(repeatPasswordProblem('abcdefgh', 'abcdefgH')).toMatch(/do not match/);
  });
});
