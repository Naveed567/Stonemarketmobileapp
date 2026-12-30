import { guestBody, guestIsValid, guestPhone, guestProblems } from './guest';

describe('guest contact', () => {
  it('normalises Pakistani and international numbers', () => {
    expect(guestPhone('0300 1234567')).toBe('03001234567');
    expect(guestPhone('+92 300 1234567')).toBe('03001234567');
    expect(guestPhone('+971 50 123 4567')).toBe('+971501234567');
    expect(guestPhone('971501234567')).toBe('+971501234567');
    expect(guestPhone('12345')).toBeNull();
    expect(guestPhone('0412345')).toBeNull();
  });

  it('reports what is missing', () => {
    expect(guestProblems({ name: '', phone: '' })).toEqual({ name: 'Enter your name', phone: 'Enter your phone number' });
    expect(guestProblems({ name: 'A', phone: '123' }).phone).toMatch(/mobile number/);
    expect(guestProblems({ name: 'x'.repeat(81), phone: '03001234567' }).name).toBeDefined();
    expect(guestIsValid({ name: 'Ayesha', phone: '03001234567' })).toBe(true);
  });

  it('sends guest fields only when signed out, and never a honeypot field', () => {
    expect(guestBody(true, { name: 'Ayesha', phone: '03001234567' })).toEqual({});
    const body = guestBody(false, { name: '  Ayesha  ', phone: '0300-1234567', city: ' Lahore ' });
    expect(body).toEqual({ name: 'Ayesha', phone: '03001234567', city: 'Lahore' });
    expect(Object.keys(body)).not.toContain('website');
  });
});
