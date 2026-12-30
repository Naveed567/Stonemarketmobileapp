import { BOOKING_RAIL, SERVICE_TYPES, SERVICE_TYPE_SLUGS, SUBCATEGORIES } from '@shared/fixers-schema';

import {
  bookingBody,
  bookingClosed,
  bookingExitNote,
  bookingFormOf,
  bookingProblems,
  bookingRail,
  bookingStatusMeta,
  bookingSubtitle,
  bookingTimeline,
  bookingTitle,
  canCancelBooking,
  canConfirmCompletion,
  cityFromSlugList,
  comboCities,
  emptyReviewForm,
  feedQuery,
  hasServicesFilters,
  linkedOrderOf,
  listHeading,
  orderCanBookService,
  parseServicesFilters,
  portfolioTabs,
  preferredDateOptions,
  providerMedia,
  providerPendingNote,
  providerSlug,
  providerSubline,
  quoteLines,
  quoteSummary,
  ratingText,
  resolveServiceSegment,
  resolveServiceSub,
  reviewBody,
  reviewProblems,
  reviewStatusLine,
  reviewableNote,
  serviceTypeFromParam,
  sortBookings,
  toBookingThread,
} from './model';
import type { BookingQuote, BuyerBooking, ProviderItem } from './types';

const ID = '64b0c0ffee64b0c0ffee64b0';
const ID2 = '64b0c0ffee64b0c0ffee64b1';
const guest = { name: '', phone: '' };

const quote = (over: Partial<BookingQuote> = {}): BookingQuote => ({
  labourRate: null,
  labourAmount: null,
  materialsAmount: null,
  totalAmount: null,
  advanceAmount: null,
  advanceStatus: 'pending',
  balanceAmount: null,
  balanceStatus: 'pending',
  ...over,
});

describe('services paths', () => {
  it('reads a provider slug, a bare id and every type slug', () => {
    expect(resolveServiceSegment(`ali-khan-rawalpindi-${ID}`)).toEqual({ kind: 'provider', id: ID });
    expect(resolveServiceSegment(ID)).toEqual({ kind: 'provider', id: ID });
    expect(resolveServiceSegment([`provider-${ID}`])).toEqual({ kind: 'provider', id: ID });
    for (const type of SERVICE_TYPES) expect(resolveServiceSegment(SERVICE_TYPE_SLUGS[type])).toEqual({ kind: 'type', type });
  });

  it('refuses anything else', () => {
    expect(resolveServiceSegment('book-me')).toEqual({ kind: 'missing' });
    expect(resolveServiceSegment(`x${ID}`)).toEqual({ kind: 'missing' }); // 25 characters, no dash before the id
    expect(resolveServiceSegment(undefined)).toEqual({ kind: 'missing' });
    expect(resolveServiceSegment('fixing_installation')).toEqual({ kind: 'missing' }); // the key is not the slug
  });

  it('resolves every sub-category slug under its own type only', () => {
    for (const type of SERVICE_TYPES)
      for (const sub of SUBCATEGORIES[type]) expect(resolveServiceSub(SERVICE_TYPE_SLUGS[type], sub.slug)).toEqual({ type, sub });
    expect(resolveServiceSub('fixing-installation', 'floor-polishing')).toBeNull();
    expect(resolveServiceSub(`ali-${ID}`, 'flooring')).toBeNull();
    expect(resolveServiceSub('nope', 'flooring')).toBeNull();
  });

  it('finds the city of a city page among the cities that have providers', () => {
    const sitemap = { combos: [
      { type: 'fixing_installation', sub: 'flooring', city: 'Lahore', count: 2 },
      { type: 'fixing_installation', sub: 'flooring', city: 'Dera Ghazi Khan', count: 1 },
      { type: 'fixing_installation', sub: 'stairs', city: 'Karachi', count: 1 },
    ] };
    const cities = comboCities(sitemap, 'fixing_installation', 'flooring');
    expect(cities).toEqual(['Lahore', 'Dera Ghazi Khan']);
    expect(cityFromSlugList('dera-ghazi-khan', cities)).toBe('Dera Ghazi Khan');
    expect(cityFromSlugList('LAHORE', cities)).toBe('Lahore');
    expect(cityFromSlugList('karachi', cities)).toBeNull();
    expect(cityFromSlugList('', cities)).toBeNull();
    expect(comboCities(null, 'fixing_installation', 'flooring')).toEqual([]);
  });

  it('uses the web path of a provider as the app segment, or the id', () => {
    expect(providerSlug({ id: ID, path: `/services/ali-lahore-${ID}` })).toBe(`ali-lahore-${ID}`);
    expect(providerSlug({ id: ID, path: '/services/fixing-installation' })).toBe(ID);
    expect(providerSlug({ id: ID, path: null })).toBe(ID);
    expect(providerSlug({ id: '', path: 'https://evil.example/x' })).toBe('');
  });
});

describe('services feed', () => {
  it('parses the city and sort filters', () => {
    expect(parseServicesFilters({ city: ' Lahore ', sort: 'jobs' })).toEqual({ city: 'Lahore', sort: 'jobs' });
    expect(parseServicesFilters({ city: ['Karachi'], sort: 'cheapest' })).toEqual({ city: 'Karachi' });
    expect(parseServicesFilters({})).toEqual({});
    expect(hasServicesFilters({})).toBe(false);
    expect(hasServicesFilters({ sort: 'rating' })).toBe(false);
    expect(hasServicesFilters({ sort: 'newest' })).toBe(true);
    expect(hasServicesFilters({ city: 'Lahore' })).toBe(true);
  });

  it('builds the feed query (a fixed city wins, rating is the default order)', () => {
    expect(feedQuery({})).toEqual({});
    expect(feedQuery({ type: 'polishing_restoration', sub: 'floor_polishing' }, { city: 'Lahore', sort: 'rating' })).toEqual({ type: 'polishing_restoration', sub: 'floor_polishing', city: 'Lahore' });
    expect(feedQuery({ type: 'fixing_installation', sub: 'flooring', city: 'Multan' }, { city: 'Lahore', sort: 'jobs' })).toEqual({ type: 'fixing_installation', sub: 'flooring', city: 'Multan', sort: 'jobs' });
  });

  it('writes the headings the site writes', () => {
    expect(listHeading({})).toBe('Stone services');
    expect(listHeading({ type: 'transport_crane' })).toBe('Transport & crane');
    expect(listHeading({ type: 'fixing_installation', sub: 'flooring' })).toBe('Flooring — Fixing & installation');
    expect(listHeading({ type: 'fixing_installation', sub: 'flooring', cityFixed: 'Lahore' })).toBe('Flooring in Lahore');
  });
});

describe('provider', () => {
  it('describes a provider without any contact detail', () => {
    expect(providerSubline({ serviceType: 'fixing_installation', teamName: 'Khan Marble Works', experienceYears: 12, teamSize: 6 })).toBe('Fixing & installation · Khan Marble Works · 12 yrs · team of 6');
    expect(providerSubline({ serviceType: 'other', teamName: null, experienceYears: 3, teamSize: null }, false)).toBe('Other services');
    expect(ratingText({ ratingAvg: 4.8, ratingCount: 1 })).toBe('4.8 (1 review)');
    expect(ratingText({ ratingAvg: 4.8, ratingCount: 12 }, true)).toBe('4.8 (12)');
    expect(ratingText({ ratingAvg: null, ratingCount: 0 })).toBe('No reviews yet');
  });

  it('puts the intro video first and keeps media ids unique across portfolio items', () => {
    const item = (id: string): ProviderItem => ({
      id,
      speciality: 'flooring',
      title: 'Lobby floor',
      description: null,
      stoneUsed: null,
      city: null,
      coverUrl: null,
      media: [{ id: 'm1', type: 'image', url: `https://cdn.example/${id}.jpg`, fallbackUrl: null, thumbnailUrl: null, durationSeconds: null, isCover: true }],
    });
    const media = providerMedia({ introVideo: { url: 'https://cdn.example/intro.m3u8', fallbackUrl: null, thumbnailUrl: 'https://cdn.example/intro.jpg' }, items: [item('a'), item('b')] });
    expect(media.map((m) => m.id)).toEqual(['intro', 'a:m1', 'b:m1']);
    expect(media[0]).toMatchObject({ type: 'video', thumbnailUrl: 'https://cdn.example/intro.jpg' });
    expect(providerMedia({ introVideo: null, items: [] })).toEqual([]);
  });

  it('offers portfolio tabs only when the work spans several sub-categories', () => {
    const items = [{ speciality: 'flooring' }, { speciality: 'stairs' }, { speciality: 'flooring' }] as ProviderItem[];
    expect(portfolioTabs('fixing_installation', items)).toEqual([
      { key: 'flooring', label: 'Flooring' },
      { key: 'stairs', label: 'Stairs' },
    ]);
    expect(portfolioTabs('fixing_installation', items.slice(0, 1))).toEqual([]);
  });
});

describe('booking form', () => {
  const provider = { serviceType: 'polishing_restoration' as const, cities: ['Islamabad', 'Rawalpindi'] };

  it('starts from the link, the provider, the order and the account', () => {
    expect(bookingFormOf({})).toEqual({ choose: true, type: 'fixing_installation', sub: '', areaSqft: '', city: '', area: '', stone: '', date: '', notes: '' });
    expect(bookingFormOf({ typeParam: 'cutting-fabrication' }).type).toBe('cutting_fabrication');
    expect(bookingFormOf({ typeParam: 'transport_crane' }).type).toBe('transport_crane');
    expect(bookingFormOf({ provider, accountCity: 'Lahore' })).toMatchObject({ choose: false, type: 'polishing_restoration', city: 'Lahore' });
    expect(bookingFormOf({ provider }).city).toBe('Islamabad');
    expect(bookingFormOf({ provider, accountCity: 'Lahore', order: { listing: { stoneName: 'Ziarat White', city: 'Quetta' }, deliveryAddress: 'House 4, DHA' } })).toMatchObject({ city: 'Quetta', stone: 'Ziarat White', area: 'House 4, DHA' });
  });

  it('keeps the buyer’s edits, fixes the type to a chosen provider and drops a foreign sub-category', () => {
    expect(bookingFormOf({ provider }, { type: 'fixing_installation', sub: 'flooring', city: '' })).toMatchObject({ choose: false, type: 'polishing_restoration', sub: '', city: '' });
    expect(bookingFormOf({ provider }, { choose: true, type: 'fixing_installation', sub: 'flooring' })).toMatchObject({ choose: true, type: 'fixing_installation', sub: 'flooring' });
    expect(bookingFormOf({}, { choose: false }).choose).toBe(true); // no provider → StoneMarket chooses
    expect(serviceTypeFromParam('nope')).toBeNull();
  });

  it('validates city, area and the guest contact', () => {
    const form = bookingFormOf({}, { city: 'Lahore' });
    expect(bookingProblems(form, true, guest)).toEqual({});
    expect(bookingProblems(bookingFormOf({}), true, guest)).toEqual({ city: 'Enter your city' });
    expect(bookingProblems({ ...form, areaSqft: '0' }, true, guest).areaSqft).toBeDefined();
    expect(bookingProblems({ ...form, areaSqft: '1,200' }, true, guest)).toEqual({});
    expect(Object.keys(bookingProblems(form, false, guest)).sort()).toEqual(['name', 'phone']);
    expect(bookingProblems(form, false, { name: 'Ayesha', phone: '0300 1234567' })).toEqual({});
  });

  it('builds the body of a signed-in booking with a chosen provider', () => {
    const form = bookingFormOf({ provider }, { sub: 'floor_polishing', areaSqft: '1,200', city: ' Lahore ', area: 'DHA Phase 5', stone: 'Ziarat White', date: '2027-01-15', notes: ' Lobby floor ' });
    expect(bookingBody(form, { signedIn: true, guest: { name: 'Typed', phone: '03001234567' }, fixerId: ID, orderId: ID2, orderVertical: 'furniture', photos: ['https://cdn.example/1.jpg'] })).toEqual({
      fixerId: ID,
      letStoneMarketChoose: false,
      serviceType: 'polishing_restoration',
      speciality: 'floor_polishing',
      areaSqft: 1200,
      city: 'Lahore',
      area: 'DHA Phase 5',
      stoneText: 'Ziarat White',
      linkedOrderId: ID2,
      linkedOrderVertical: 'furniture',
      preferredDate: '2027-01-15',
      notes: 'Lobby floor',
      sitePhotoUrls: ['https://cdn.example/1.jpg'],
    });
  });

  it('builds a guest body: name + phone, no photos, never the honeypot', () => {
    const form = bookingFormOf({ provider }, { choose: true, type: 'fixing_installation', city: 'Multan' });
    const body = bookingBody(form, { signedIn: false, guest: { name: ' Ayesha ', phone: '0300 1234567' }, fixerId: ID, photos: ['https://cdn.example/1.jpg'] });
    expect(body).toEqual({ name: 'Ayesha', phone: '03001234567', letStoneMarketChoose: true, serviceType: 'fixing_installation', city: 'Multan', sitePhotoUrls: [] });
    expect(body).not.toHaveProperty('website');
    expect(body).not.toHaveProperty('fixerId');
  });

  it('reads the linked order of the link', () => {
    expect(linkedOrderOf(ID, 'furniture')).toEqual({ id: ID, vertical: 'furniture' });
    expect(linkedOrderOf(ID, undefined)).toEqual({ id: ID, vertical: null });
    expect(linkedOrderOf('12', 'stone')).toEqual({ id: null, vertical: 'stone' });
  });

  it('offers Pakistan days from today, whatever the device zone', () => {
    // 2026-12-31 20:30 UTC is already 1 Jan 2027, 01:30 in Pakistan.
    const options = preferredDateOptions(Date.UTC(2026, 11, 31, 20, 30), 3);
    expect(options).toEqual([
      { value: '', label: 'No preference' },
      { value: '2027-01-01', label: 'Today — Fri, 1 Jan 2027' },
      { value: '2027-01-02', label: 'Tomorrow — Sat, 2 Jan 2027' },
      { value: '2027-01-03', label: 'Sun, 3 Jan 2027' },
    ]);
  });
});

describe('bookings', () => {
  it('labels and tones every status', () => {
    expect(bookingStatusMeta('advance_received')).toEqual({ label: 'Advance received', tone: 'info' });
    expect(bookingStatusMeta('disputed')).toEqual({ label: 'Disputed', tone: 'danger' });
    expect(bookingStatusMeta('on_hold')).toEqual({ label: 'On hold', tone: 'neutral' });
    expect(bookingStatusMeta(null).label).toBe('Booking');
  });

  it('walks the rail and replaces it by a note on an exit', () => {
    const rail = bookingRail('assigned');
    expect(rail?.map((s) => s.status)).toEqual([...BOOKING_RAIL]);
    expect(rail?.filter((s) => s.state === 'done').map((s) => s.status)).toEqual(['new', 'quoted', 'confirmed', 'advance_received']);
    expect(rail?.find((s) => s.state === 'current')?.status).toBe('assigned');
    expect(bookingRail('settled')?.every((s) => s.state === 'done')).toBe(true);
    expect(bookingRail('cancelled')).toBeNull();
    expect(bookingExitNote({ status: 'cancelled', cancelReason: 'Cancelled by buyer' })).toBe('Cancelled — Cancelled by buyer');
    expect(bookingExitNote({ status: 'disputed', cancelReason: null })).toMatch(/StoneMarket team/);
    expect(bookingExitNote({ status: 'quoted', cancelReason: null })).toBeNull();
  });

  it('titles a booking and names the provider only when the API sent one', () => {
    expect(bookingTitle({ serviceType: 'fixing_installation', speciality: 'flooring' })).toBe('Fixing & installation · Flooring');
    expect(bookingTitle({ serviceType: 'other', speciality: null })).toBe('Other services');
    expect(bookingSubtitle({ city: 'Lahore', areaSqft: 1200, stoneText: 'Ziarat White', provider: null })).toBe('Lahore · 1,200 sq ft · Ziarat White');
    expect(bookingSubtitle({ city: 'Lahore', areaSqft: null, stoneText: null, provider: { firstName: 'Ali', photoUrl: null, startDate: null, path: '' } })).toBe('Lahore · Ali');
    expect(providerPendingNote({ providerChosen: true })).toMatch(/^Your chosen provider/);
    expect(providerPendingNote({ providerChosen: false })).toMatch(/^StoneMarket is choosing/);
  });

  it('shows the quote without the fee, and nothing before it exists', () => {
    expect(quoteLines(quote())).toBeNull();
    expect(quoteSummary(quote())).toBeNull();
    const q = quote({ labourRate: 80, labourAmount: 96000, materialsAmount: 24000, totalAmount: 120000, advanceAmount: 36000, advanceStatus: 'received', balanceAmount: 84000 });
    expect(quoteSummary(q)).toBe('Total PKR 120,000 · advance PKR 36,000 (received)');
    expect(quoteLines(q)).toEqual([
      { key: 'labour', label: 'Labour (PKR 80 rate)', amount: 'PKR 96,000' },
      { key: 'materials', label: 'Materials', amount: 'PKR 24,000' },
      { key: 'total', label: 'Total', amount: 'PKR 120,000', strong: true },
      { key: 'advance', label: 'Advance to StoneMarket', amount: 'PKR 36,000', received: true },
      { key: 'balance', label: 'Balance after completion', amount: 'PKR 84,000', received: false },
    ]);
    expect(quoteLines(quote({ labourAmount: 5000, totalAmount: 5000 }))?.map((l) => l.key)).toEqual(['labour', 'total', 'advance']);
  });

  it('allows cancel before assignment, confirm after completion, no messages once closed', () => {
    expect(['new', 'quoted', 'confirmed', 'advance_received'].every(canCancelBooking)).toBe(true);
    expect(['assigned', 'in_progress', 'completed', 'settled', 'cancelled', 'disputed', null].some(canCancelBooking)).toBe(false);
    expect(canConfirmCompletion({ status: 'completed', buyerConfirmedAt: null })).toBe(true);
    expect(canConfirmCompletion({ status: 'completed', buyerConfirmedAt: '2027-01-02T00:00:00.000Z' })).toBe(false);
    expect(canConfirmCompletion({ status: 'in_progress', buyerConfirmedAt: null })).toBe(false);
    expect(bookingClosed('cancelled') && bookingClosed('settled')).toBe(true);
    expect(bookingClosed('completed')).toBe(false);
  });

  it('maps the thread without names, using the preview of an attachment-only message', () => {
    expect(
      toBookingThread([
        { id: '1', sender: 'buyer', body: 'Salam', createdAt: '2027-01-01T10:00:00.000Z' },
        { id: '2', sender: 'admin', body: 'Quote sent', createdAt: '2027-01-01T11:00:00.000Z' },
        { id: '3', sender: 'seller', body: '', preview: '📷 Photo', attachments: [{}], createdAt: '2027-01-02T11:00:00.000Z' },
      ]),
    ).toEqual([
      { id: '1', body: 'Salam', mine: true, author: undefined, createdAt: '2027-01-01T10:00:00.000Z' },
      { id: '2', body: 'Quote sent', mine: false, author: 'StoneMarket', createdAt: '2027-01-01T11:00:00.000Z' },
      { id: '3', body: '📷 Photo', mine: false, author: 'Provider', createdAt: '2027-01-02T11:00:00.000Z' },
    ]);
    expect(toBookingThread(null)).toEqual([]);
  });

  it('orders the history newest first and the list by latest activity', () => {
    const timeline = bookingTimeline([
      { status: 'new', note: 'Booking requested', at: '2027-01-01T10:00:00.000Z' },
      { status: 'quoted', note: null, at: '2027-01-02T10:00:00.000Z' },
      { status: 'quoted', note: 'Provider accepted the quote', at: '2027-01-02T10:00:00.000Z' },
    ]);
    expect(timeline.map((t) => [t.label, t.note, t.latest])).toEqual([
      ['Quoted', 'Provider accepted the quote', true],
      ['Quoted', null, false],
      ['New', 'Booking requested', false],
    ]);
    expect(new Set(timeline.map((t) => t.key)).size).toBe(3);
    const rows = [
      { id: 'a', updatedAt: '2027-01-01T00:00:00.000Z' },
      { id: 'b', updatedAt: '2027-01-03T00:00:00.000Z' },
    ] as BuyerBooking[];
    expect(sortBookings(rows).map((b) => b.id)).toEqual(['b', 'a']);
    expect(sortBookings(undefined)).toEqual([]);
  });
});

describe('rating a booking', () => {
  it('starts from the account and asks for stars, a sentence, a name and consent', () => {
    const form = emptyReviewForm({ name: ' Ayesha ', city: 'Lahore' });
    expect(form).toEqual({ rating: 0, title: '', body: '', name: 'Ayesha', city: 'Lahore', consent: true });
    expect(Object.keys(reviewProblems(form)).sort()).toEqual(['body', 'rating']);
    expect(Object.keys(reviewProblems({ ...emptyReviewForm(null), rating: 5, body: 'Very clean finish.', consent: false })).sort()).toEqual(['consent', 'name']);
    expect(reviewProblems({ ...form, rating: 4, body: 'Very clean finish.' })).toEqual({});
  });

  it('builds the review body without the honeypot', () => {
    const body = reviewBody(ID, { rating: 4, title: ' Great ', body: ' Very clean finish. ', name: ' Ayesha ', city: '', consent: true });
    expect(body).toEqual({ bookingId: ID, rating: 4, title: 'Great', body: 'Very clean finish.', reviewerName: 'Ayesha', consentPublic: true });
    expect(body).not.toHaveProperty('website');
  });

  it('says where a review stands', () => {
    expect(reviewStatusLine({ status: 'pending', rating: 4 })).toBe('★★★★☆ · with StoneMarket for approval');
    expect(reviewStatusLine({ status: 'approved', rating: 5 })).toBe("★★★★★ · published on the provider's page");
    expect(reviewableNote(null)).toMatch(/completed bookings/);
    expect(reviewableNote({ status: 'approved' })).toMatch(/live/);
    expect(reviewableNote({ status: 'pending' })).toMatch(/approval/);
  });
});

describe('order → service', () => {
  it('offers a service booking on every order that is not cancelled or disputed', () => {
    expect(['new', 'confirmed', 'in_delivery', 'delivered', 'settled'].every(orderCanBookService)).toBe(true);
    expect(['cancelled', 'disputed', '', null, undefined].some(orderCanBookService)).toBe(false);
  });
});
