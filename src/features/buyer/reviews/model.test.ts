import {
  allowsMedia,
  averageText,
  channelChip,
  clampBody,
  consentText,
  emptyReviewForm,
  filledStars,
  firstProblem,
  inviteTokenOf,
  parseWriteParams,
  photoSlotsLeft,
  reviewBody,
  reviewCountText,
  reviewPathOf,
  reviewProblems,
  reviewVideoRejection,
  shareStoneMarketText,
  showReviewCta,
  starLabel,
  starsLabel,
  videoStatusText,
  type ReviewForm,
} from './model';

const ID = 'a'.repeat(24);
const TOKEN = 'b'.repeat(64);
const good: ReviewForm = { rating: 5, title: ' Great ', body: ' Delivered on time, well packed. ', name: ' Ali ', city: ' Lahore ', consent: true };

describe('public reviews', () => {
  it('shows the order chip for verified reviews only', () => {
    expect(channelChip({ source: 'invite', channel: 'whatsapp' })).toBe('Ordered on WhatsApp');
    expect(channelChip({ source: 'account', channel: 'platform' })).toBe('Ordered on StoneMarket');
    expect(channelChip({ source: 'invite', channel: 'other' })).toBeNull();
    expect(channelChip({ source: 'open', channel: 'whatsapp' })).toBeNull();
  });

  it('clamps long text until expanded', () => {
    const long = 'x'.repeat(200);
    expect(clampBody(long, false)).toEqual({ text: `${'x'.repeat(180)}…`, clamped: true });
    expect(clampBody(long, true)).toEqual({ text: long, clamped: false });
    expect(clampBody('short', false)).toEqual({ text: 'short', clamped: false });
  });

  it('words the summary', () => {
    expect(reviewCountText(1)).toBe('from 1 buyer review');
    expect(reviewCountText(1200)).toBe('from 1,200 buyer reviews');
    expect(averageText(4.66)).toBe('4.7');
    expect(averageText(null)).toBeNull();
    expect(filledStars(4.5)).toBe(5);
    expect(filledStars(9)).toBe(5);
    expect(filledStars(null)).toBe(0);
    expect(starsLabel(4)).toBe('4 out of 5 stars');
    expect(starLabel(1)).toBe('1 star');
    expect(starLabel(3)).toBe('3 stars');
  });
});

describe('which path', () => {
  it('reads an invite token', () => {
    expect(inviteTokenOf(TOKEN)).toBe(TOKEN);
    expect(inviteTokenOf([TOKEN.toUpperCase()])).toBe(TOKEN);
    expect(inviteTokenOf('abc')).toBeNull();
    expect(inviteTokenOf(undefined)).toBeNull();
  });

  it('reads the write params, dropping bad ids', () => {
    expect(parseWriteParams({ orderId: ID, vertical: 'Furniture' })).toEqual({ orderId: ID, bookingId: null, vertical: 'furniture' });
    expect(parseWriteParams({ bookingId: [ID], orderId: 'nope' })).toEqual({ orderId: null, bookingId: ID, vertical: null });
    expect(parseWriteParams({})).toEqual({ orderId: null, bookingId: null, vertical: null });
  });

  it('resolves the path as the API does', () => {
    expect(reviewPathOf({ token: TOKEN, bookingId: ID, signedIn: true, eligible: true })).toBe('invite');
    expect(reviewPathOf({ bookingId: ID, signedIn: true, eligible: false })).toBe('booking');
    expect(reviewPathOf({ signedIn: true, eligible: true })).toBe('account');
    expect(reviewPathOf({ signedIn: true, eligible: false })).toBe('open');
    expect(reviewPathOf({ signedIn: false, eligible: true })).toBe('open');
    expect((['invite', 'booking', 'account', 'open'] as const).map(allowsMedia)).toEqual([true, false, true, false]);
  });

  it('offers "Rate your experience" on a finished order of an eligible buyer', () => {
    expect(showReviewCta('delivered', true)).toBe(true);
    expect(showReviewCta('settled', true)).toBe(true);
    expect(showReviewCta('dispatched', true)).toBe(false);
    expect(showReviewCta('delivered', false)).toBe(false);
    expect(showReviewCta('delivered', undefined)).toBe(false);
  });
});

describe('the form', () => {
  it('starts from the prefill; only the booking form has consent ticked', () => {
    expect(emptyReviewForm({ name: ' Ali ', city: null }, 'invite')).toEqual({ rating: 0, title: '', body: '', name: 'Ali', city: '', consent: false });
    expect(emptyReviewForm({}, 'booking').consent).toBe(true);
  });

  it('validates with the site wording, in its order', () => {
    expect(reviewProblems(good, 'open')).toEqual({});
    const empty = emptyReviewForm();
    expect(reviewProblems(empty, 'open')).toEqual({
      rating: 'Tap the stars to rate your experience.',
      body: 'Tell us a little more — at least a sentence.',
      name: 'Your name is required.',
      consent: 'Please tick the consent box so we may show your review.',
    });
    expect(firstProblem(reviewProblems(empty, 'open'))).toBe('Tap the stars to rate your experience.');
    expect(firstProblem(reviewProblems({ ...good, body: 'too short' }, 'account'))).toBe('Tell us a little more — at least a sentence.');
    expect(firstProblem(reviewProblems({ ...empty, consent: false }, 'booking'))).toBe('Pick a star rating.');
    expect(reviewProblems({ ...good, consent: false }, 'booking').consent).toBe('Tick the box so we may publish your review.');
    expect(firstProblem(reviewProblems(good, 'invite', 'error'))).toBe('Remove the failed video (or retry) before submitting.');
    expect(firstProblem(reviewProblems(good, 'invite', 'processing'))).toBeNull();
  });

  it('builds the body per path — never the honeypot', () => {
    expect(reviewBody(good, { path: 'invite', token: TOKEN, mediaIds: ['m1', 'm1', 'm2'] })).toEqual({
      token: TOKEN,
      rating: 5,
      title: 'Great',
      body: 'Delivered on time, well packed.',
      reviewerName: 'Ali',
      reviewerCity: 'Lahore',
      consentPublic: true,
      mediaIds: ['m1', 'm2'],
    });
    const booking = reviewBody({ ...good, title: '', city: '' }, { path: 'booking', bookingId: ID, token: TOKEN, mediaIds: ['m1'] });
    expect(booking).toEqual({ bookingId: ID, rating: 5, body: 'Delivered on time, well packed.', reviewerName: 'Ali', consentPublic: true });
    const open = reviewBody(good, { path: 'open', mediaIds: ['m1'] });
    expect(open).not.toHaveProperty('mediaIds');
    expect(open).not.toHaveProperty('token');
    expect(open).not.toHaveProperty('website');
    expect(reviewBody(good, { path: 'account' })).not.toHaveProperty('mediaIds');
  });

  it('words the consent per path', () => {
    expect(consentText('invite')).toContain('photos/video');
    expect(consentText('open')).not.toContain('photos');
    expect(consentText('booking')).toContain("provider's page");
  });
});

describe('media limits', () => {
  it('counts photo slots', () => {
    expect(photoSlotsLeft(0)).toBe(5);
    expect(photoSlotsLeft(3, 1)).toBe(1);
    expect(photoSlotsLeft(5, 2)).toBe(0);
  });

  it('rejects a video over 150 MB or 60 seconds', () => {
    expect(reviewVideoRejection({ bytes: 10_000_000, durationMs: 45_000 })).toBeNull();
    expect(reviewVideoRejection({ bytes: null, durationMs: null })).toBeNull();
    expect(reviewVideoRejection({ bytes: 151 * 1024 * 1024 })).toContain('150 MB');
    expect(reviewVideoRejection({ durationMs: 60_500 })).toBeNull();
    expect(reviewVideoRejection({ durationMs: 62_000 })).toBe('Keep the video under 60 seconds.');
  });

  it('words the upload status', () => {
    expect(videoStatusText('uploading', 41.6)).toBe('42%');
    expect(videoStatusText('processing', 100)).toBe('Processing…');
    expect(videoStatusText('error', 10)).toBe('Failed');
  });

  it('shares the site from the config URL', () => {
    expect(shareStoneMarketText('https://example.test/')).toMatch(/buyer guarantee: https:\/\/example\.test$/);
  });
});
