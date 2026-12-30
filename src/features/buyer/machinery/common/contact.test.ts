import { accountContactComplete, contactBody, contactProblems, initialContact } from './contact';

describe('lead contact (machinery / blocks forms)', () => {
  it('starts from the account when signed in', () => {
    expect(initialContact({ name: ' Ali ', phone: '03001234567', city: 'Lahore' })).toEqual({ name: 'Ali', phone: '03001234567', city: 'Lahore' });
    expect(initialContact(null)).toEqual({ name: '', phone: '', city: '' });
  });

  it('knows when the account is enough', () => {
    expect(accountContactComplete({ name: 'Ali', phone: '03001234567' })).toBe(true);
    expect(accountContactComplete({ name: 'Ali', phone: null })).toBe(false);
    expect(accountContactComplete({ name: '', phone: '03001234567' })).toBe(false);
    expect(accountContactComplete(null)).toBe(false);
  });

  it('validates and builds the body', () => {
    expect(contactProblems({ name: '', phone: '' })).toEqual({ name: expect.any(String), phone: expect.any(String) });
    expect(contactProblems({ name: 'Ali', phone: '0300 1234567' })).toEqual({});
    expect(contactBody({ name: ' Ali ', phone: '+92 300 1234567', city: ' Lahore ' })).toEqual({ name: 'Ali', phone: '03001234567', city: 'Lahore' });
    expect(contactBody({ name: 'Sam', phone: '+971 50 123 4567' })).toEqual({ name: 'Sam', phone: '+971501234567' });
    expect(contactBody({ name: 'Ali', phone: '03001234567', city: '' })).not.toHaveProperty('city');
  });
});
