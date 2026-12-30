import {
  buildInquiryBody,
  confirmationHeadline,
  confirmationWhatsAppText,
  defaultInquiryMessage,
  followUpFor,
  inquiryPlaceholder,
  inquiryProblems,
  MESSAGE_MAX,
  parseSentParams,
  sentParamsOf,
  showsServicesLine,
} from './model';

const LISTING = '6b07c9a32735c13fd02ccbd3';
const INQUIRY = '6b211298a9009249e38fee02';
const noGuest = { name: '', phone: '' };

describe('inquiry message', () => {
  it('starts with a question about the stone', () => {
    expect(defaultInquiryMessage('Ziarat White')).toBe('Is Ziarat White available? What is the best rate?');
    expect(defaultInquiryMessage('  ')).toBe('Is this available? What is the best rate?');
  });
  it('keeps the buyer site’s example as the placeholder', () => {
    expect(inquiryPlaceholder('Ziarat White')).toBe('e.g. Is Ziarat White available? I need it for a 1200 sq ft house in Rawalpindi. What is the best rate?');
  });
  it('never mentions a dealer', () => {
    expect(`${defaultInquiryMessage('X')} ${inquiryPlaceholder('X')}`.toLowerCase()).not.toContain('dealer');
  });
});

describe('inquiryProblems', () => {
  it('a signed-in buyer only needs a message', () => {
    expect(inquiryProblems({ message: 'Hello', signedIn: true, guest: noGuest })).toEqual({});
    expect(inquiryProblems({ message: '   ', signedIn: true, guest: noGuest })).toEqual({ message: 'Please write a short message first.' });
    expect(inquiryProblems({ message: 'x'.repeat(MESSAGE_MAX + 1), signedIn: true, guest: noGuest }).message).toMatch(/2000/);
  });
  it('a guest also needs a name and a phone number', () => {
    const problems = inquiryProblems({ message: 'Hello', signedIn: false, guest: noGuest });
    expect(problems.name).toBeTruthy();
    expect(problems.phone).toBeTruthy();
    expect(inquiryProblems({ message: 'Hello', signedIn: false, guest: { name: 'Test Buyer', phone: '0399 0000001' } })).toEqual({});
    expect(inquiryProblems({ message: 'Hello', signedIn: false, guest: { name: 'Test Buyer', phone: '12345' } }).phone).toBeTruthy();
  });
});

describe('buildInquiryBody', () => {
  it('signed in: listing + message only, whatever was typed in the guest fields', () => {
    expect(buildInquiryBody({ listingId: LISTING, message: '  Is it available?  ', signedIn: true, guest: { name: 'Someone', phone: '03990000001' } })).toEqual({
      listingId: LISTING,
      message: 'Is it available?',
    });
  });
  it('guest: adds the name and the normalised phone', () => {
    expect(buildInquiryBody({ listingId: LISTING, message: 'Hi', signedIn: false, guest: { name: ' Test Buyer ', phone: '+92 399 0000001' } })).toEqual({
      listingId: LISTING,
      message: 'Hi',
      name: 'Test Buyer',
      phone: '03990000001',
    });
  });
  it('never sends the honeypot field and trims an over-long message', () => {
    const body = buildInquiryBody({ listingId: LISTING, message: 'y'.repeat(MESSAGE_MAX + 50), signedIn: false, guest: { name: 'A B', phone: '03990000001' } });
    expect(Object.keys(body)).not.toContain('website');
    expect(body.message).toHaveLength(MESSAGE_MAX);
  });
});

describe('sentParamsOf', () => {
  it('signed-in buyer', () => {
    expect(sentParamsOf({ inquiry: { id: INQUIRY, refNumber: 'Q-10036' }, guest: false, account: null }, { vertical: 'stone', title: 'Mosaic Marble' })).toEqual({
      ref: 'Q-10036',
      vertical: 'stone',
      id: INQUIRY,
      title: 'Mosaic Marble',
    });
  });
  it('guest with a new account carries the phone for the claim', () => {
    expect(sentParamsOf({ inquiry: { id: INQUIRY, refNumber: 'Q-10035' }, guest: true, account: 'new' }, { vertical: 'stone', guestPhone: '0399-0000001' })).toEqual({
      ref: 'Q-10035',
      vertical: 'stone',
      id: INQUIRY,
      guest: '1',
      account: 'new',
      phone: '03990000001',
    });
  });
  it('guest with an existing account', () => {
    expect(sentParamsOf({ inquiry: { id: INQUIRY }, guest: true, account: 'existing' }, { vertical: 'furniture', guestPhone: '03990000001' })).toMatchObject({ ref: null, guest: '1', account: 'existing' });
  });
});

describe('parseSentParams', () => {
  it('reads what the app wrote', () => {
    expect(parseSentParams({ ref: 'Q-10035', vertical: 'supplies', id: INQUIRY, guest: '1', account: 'existing', phone: '03990000001', title: 'Diamond blade' })).toEqual({
      ref: 'Q-10035',
      vertical: 'supplies',
      id: INQUIRY,
      guest: true,
      account: 'existing',
      phone: '03990000001',
      title: 'Diamond blade',
    });
  });
  it('drops anything with the wrong shape (deep links are untrusted)', () => {
    expect(parseSentParams({ ref: '<b>x</b>', vertical: 'admin', id: '../../x', account: 'existing', phone: 'call me', title: ['a', 'b'] })).toEqual({
      ref: null,
      vertical: 'stone',
      id: null,
      guest: false,
      account: null,
      phone: null,
      title: 'a',
    });
  });
  it('accepts an international phone', () => {
    expect(parseSentParams({ guest: '1', phone: '+971501234567' })).toMatchObject({ guest: true, account: 'new', phone: '+971501234567' });
  });
});

describe('confirmation', () => {
  it('headline and WhatsApp text are the buyer site’s', () => {
    expect(confirmationHeadline('stone')).toBe('Got it — a StoneMarket advisor will call you within 24 hours.');
    expect(confirmationHeadline('services')).toBe('Service booked through StoneMarket');
    expect(confirmationWhatsAppText('Q-10035')).toBe('Hi StoneMarket, my inquiry reference is Q-10035.');
    expect(confirmationWhatsAppText(null)).toBe('Hi StoneMarket, my inquiry reference is (pending).');
  });
  it('signed in → the thread (bookings for services)', () => {
    expect(followUpFor({ guest: false, account: null, id: INQUIRY, vertical: 'stone' }, true)).toMatchObject({ kind: 'thread', label: 'View conversation' });
    expect(followUpFor({ guest: false, account: null, id: INQUIRY, vertical: 'services' }, true)).toMatchObject({ kind: 'thread', label: 'View booking' });
    expect(followUpFor({ guest: false, account: null, id: null, vertical: 'stone' }, true).kind).toBe('inquiries');
  });
  it('guest + new account → create a password; guest + existing → sign in', () => {
    expect(followUpFor({ guest: true, account: 'new', id: INQUIRY, vertical: 'stone' }, false)).toMatchObject({ kind: 'sign-up', label: 'Create a password to track replies' });
    expect(followUpFor({ guest: true, account: 'existing', id: INQUIRY, vertical: 'stone' }, false)).toMatchObject({ kind: 'sign-in', label: 'Sign in to see replies' });
  });
  it('a guest inquiry viewed after signing in goes to the list, never to a thread that may belong to another number', () => {
    expect(followUpFor({ guest: true, account: 'new', id: INQUIRY, vertical: 'stone' }, true).kind).toBe('inquiries');
  });
  it('the services line shows for stone and furniture only', () => {
    expect(showsServicesLine('stone')).toBe(true);
    expect(showsServicesLine('furniture')).toBe(true);
    expect(showsServicesLine('machinery')).toBe(false);
    expect(showsServicesLine('services')).toBe(false);
  });
});
