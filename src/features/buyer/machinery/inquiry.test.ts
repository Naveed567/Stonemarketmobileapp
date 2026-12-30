import { machineryInquiryBody, machineryInquiryProblems, machineryWantedBody, machineryWantedProblems } from './inquiry';

const contact = { name: ' Ali ', phone: '0300 1234567', city: ' Lahore ' };

describe('machinery inquiry', () => {
  it('needs a name and a valid phone, message optional', () => {
    expect(machineryInquiryProblems({ contact: { name: '', phone: '' }, message: '', wantsSimilar: false })).toEqual({ name: expect.any(String), phone: expect.any(String) });
    expect(machineryInquiryProblems({ contact, message: '', wantsSimilar: false })).toEqual({});
    expect(machineryInquiryProblems({ contact, message: 'x'.repeat(1001), wantsSimilar: false }).message).toBeDefined();
  });

  it('builds the body the controller reads — never the honeypot', () => {
    expect(machineryInquiryBody({ contact, message: ' When can I see it? ', wantsSimilar: true })).toEqual({ name: 'Ali', phone: '03001234567', city: 'Lahore', message: 'When can I see it?', wantsSimilar: true });
    const bare = machineryInquiryBody({ contact: { name: 'Ali', phone: '03001234567' }, message: '  ', wantsSimilar: false });
    expect(bare).toEqual({ name: 'Ali', phone: '03001234567', wantsSimilar: false });
    expect(bare).not.toHaveProperty('website');
  });
});

describe('machinery wanted request', () => {
  it('needs the description', () => {
    expect(machineryWantedProblems({ contact, message: ' ' }).message).toBeDefined();
    expect(machineryWantedProblems({ contact, message: 'Used bridge saw under 40 lakh' })).toEqual({});
    expect(machineryWantedProblems({ contact, message: 'x'.repeat(1001) }).message).toBeDefined();
  });

  it('builds the body', () => {
    expect(machineryWantedBody({ contact, message: ' Used bridge saw ' })).toEqual({ name: 'Ali', phone: '03001234567', city: 'Lahore', message: 'Used bridge saw' });
  });
});
