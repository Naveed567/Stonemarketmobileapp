import { contactApiValue, contactProblem, emailProblem, normalizeEmail } from './contact';

describe('email', () => {
  it('normalises', () => {
    expect(normalizeEmail('  Someone@Example.COM ')).toBe('someone@example.com');
  });
  it('validates', () => {
    expect(emailProblem('')).toBe('Enter your email address');
    for (const bad of ['someone', 'someone@', 'someone@example', 'some one@example.com', '@example.com']) expect(emailProblem(bad)).toBe('Enter a valid email address');
    expect(emailProblem('someone@example.com')).toBeNull();
    expect(emailProblem(`${'a'.repeat(250)}@example.com`)).toBe('Enter a valid email address');
  });
});

describe('contact input', () => {
  it('email → the normalised address', () => {
    expect(contactApiValue({ kind: 'email', value: ' Someone@Example.com' })).toBe('someone@example.com');
    expect(contactApiValue({ kind: 'email', value: 'nope' })).toBeNull();
    expect(contactProblem({ kind: 'email', value: 'nope' })).toMatch(/valid email/);
  });
  it('phone → the form the API stores', () => {
    expect(contactApiValue({ kind: 'phone', value: '0399 0000000', phoneKind: 'pk' })).toBe('03990000000');
    expect(contactApiValue({ kind: 'phone', value: '+971 50 123 4567', phoneKind: 'intl' })).toBe('+971501234567');
    expect(contactApiValue({ kind: 'phone', value: '12345', phoneKind: 'pk' })).toBeNull();
    expect(contactProblem({ kind: 'phone', value: '', phoneKind: 'pk' })).toBe('Enter your phone number');
    expect(contactProblem({ kind: 'phone', value: '0399 0000000', phoneKind: 'pk' })).toBeNull();
  });
});
