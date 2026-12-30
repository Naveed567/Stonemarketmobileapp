import { E164_RE, LINE_TERMS, SELLER_TERMS, type LineFlags } from '@shared/seller-schema';
import {
  DOCUMENT_LIMITS,
  ONBOARDING_LINES,
  cleanLineAnswers,
  missingAnswers,
  onboardingState,
  type OnboardingProfileLike,
} from '@shared/seller-schema/onboarding';

import {
  WIZARD_STEPS,
  attentionText,
  businessFormOf,
  businessPayload,
  canRemoveDoc,
  canUploadDocs,
  changeSteps,
  countryForE164,
  docTag,
  documentRows,
  e164Of,
  fieldForServerError,
  fileProblem,
  fillSteps,
  firstListingPath,
  firstProblem,
  formatBytes,
  initialStep,
  isLocked,
  isWaiting,
  linesFormOf,
  linesPayload,
  needsBusinessFirst,
  nextStep,
  offeredLines,
  phoneFieldOf,
  prevStep,
  resumeStep,
  reviewModeOf,
  sameBusiness,
  sameLines,
  setAnswer,
  shownStep,
  stepDone,
  stepFromParam,
  tempFileName,
  termsAcceptLabel,
  termsBlocks,
  toggleLine,
  validateBusiness,
  validateLines,
  viewOf,
  type BusinessForm,
  type LinesForm,
} from './model';
import type { OnboardingData, OnboardingDoc, OnboardingProfile } from './types';

const FLAGS: LineFlags = { blocks: true, services: true, supplies: true };
const APP_ALL = { machinery: true, blocks: true, services: true, supplies: true };
const APP_NONE = { machinery: false, blocks: false, services: false, supplies: false };
const USER = { name: 'Ali Raza', phone: '03001234567', city: 'Rawalpindi' };

const profile = (over: Partial<OnboardingProfile> = {}): OnboardingProfile => ({
  id: 'p1',
  businessName: 'Khan Marble Traders',
  contactName: 'Ali Raza',
  city: 'Rawalpindi',
  marketArea: 'Misrial Road',
  country: 'PK',
  currency: 'PKR',
  description: null,
  website: null,
  whatsappNumber: '03001234567',
  phoneE164: '+923001234567',
  verificationStatus: 'pending',
  rejectionReason: null,
  verticals: [],
  requestedVerticals: [],
  termsAcceptedAt: null,
  termsVersion: null,
  lineTerms: [],
  onboardingStep: 'business',
  onboardingSubmittedAt: null,
  createdAt: '2026-01-05T10:00:00.000Z',
  ...over,
});

const doc = (over: Partial<OnboardingDoc> = {}): OnboardingDoc => ({
  id: 'a'.repeat(24),
  kind: 'ntn',
  kindLabel: 'NTN / registration certificate',
  fileName: 'ntn.pdf',
  mime: 'application/pdf',
  size: 120_000,
  status: 'pending',
  rejectReason: null,
  reviewedAt: null,
  createdAt: '2026-01-05T10:00:00.000Z',
  ...over,
});

/** The state exactly as the API derives it (same shared model). */
const dataOf = (p: OnboardingProfile | null, extra: { documents?: OnboardingDoc[]; answers?: OnboardingData['answers']; row?: Partial<OnboardingProfileLike> } = {}): OnboardingData => {
  const documents = extra.documents ?? [];
  const answers = extra.answers ?? {};
  const row: OnboardingProfileLike | null = p ? { ...p, onboardingAnswers: answers, ...extra.row } : null;
  return {
    state: onboardingState(row, USER, FLAGS, { documents }),
    profile: p,
    answers,
    documents,
    flags: FLAGS,
    declarable: [],
    user: USER,
  };
};

const STONE_ANSWERS = { STONE: { productTypes: ['slabs'] } };
const accepted = { termsAcceptedAt: '2026-01-06T10:00:00.000Z', termsVersion: SELLER_TERMS.version };
/** Everything filled in, not sent yet. */
const ready = (over: Partial<OnboardingProfile> = {}, row: Partial<OnboardingProfileLike> = {}) =>
  dataOf(profile({ requestedVerticals: ['STONE'], verticals: ['STONE'], ...accepted, ...over }), { documents: [doc()], answers: STONE_ANSWERS, row });

describe('steps', () => {
  it('has the web wizard’s five steps in order', () => {
    expect([...WIZARD_STEPS]).toEqual(['business', 'lines', 'documents', 'terms', 'review']);
    expect(nextStep('business')).toBe('lines');
    expect(nextStep('review')).toBe('review');
    expect(prevStep('lines')).toBe('business');
    expect(prevStep('business')).toBe('business');
  });

  it('reads ?step= and ignores anything that is not a wizard step', () => {
    expect(stepFromParam('documents')).toBe('documents');
    expect(stepFromParam(' Terms ')).toBe('terms');
    expect(stepFromParam(['lines', 'review'])).toBe('lines');
    for (const bad of [undefined, null, '', 'account', 'first_listing', 'nope', 3, {}]) expect(stepFromParam(bad)).toBeNull();
  });

  it('resumes at the first step that still needs something', () => {
    expect(resumeStep(null)).toBe('business');
    expect(resumeStep(dataOf(null).state)).toBe('business');
    expect(resumeStep(dataOf(profile()).state)).toBe('lines');
    const withLines = profile({ requestedVerticals: ['STONE'], verticals: ['STONE'] });
    expect(resumeStep(dataOf(withLines, { answers: STONE_ANSWERS }).state)).toBe('documents');
    expect(resumeStep(dataOf(withLines, { answers: STONE_ANSWERS, documents: [doc()] }).state)).toBe('terms');
    expect(resumeStep(ready().state)).toBe('review');
  });

  it('resumes at a fill-in step even when the account has no phone ("account" is not a wizard step)', () => {
    const state = onboardingState(null, { name: 'Ali', phone: null }, FLAGS, {});
    expect(state.current).toBe('account');
    expect(resumeStep(state)).toBe('business');
  });

  it('opens on the link’s step, else where the seller left off', () => {
    const state = dataOf(profile()).state;
    expect(initialStep('terms', state)).toBe('terms');
    expect(initialStep(null, state)).toBe('lines');
  });

  it('holds lines / documents / terms until the business details exist', () => {
    const none = dataOf(null);
    expect(needsBusinessFirst('business', none)).toBe(false);
    expect(needsBusinessFirst('review', none)).toBe(false);
    for (const s of ['lines', 'documents', 'terms'] as const) {
      expect(needsBusinessFirst(s, none)).toBe(true);
      expect(needsBusinessFirst(s, dataOf(profile()))).toBe(false);
    }
  });
});

describe('status after sending', () => {
  const sent = ready({ onboardingSubmittedAt: '2026-01-07T10:00:00.000Z' });

  it('before sending: the checklist, editable', () => {
    const d = ready();
    expect(d.state.canSubmit).toBe(true);
    expect(isLocked(d.state)).toBe(false);
    expect(viewOf(d)).toBe('wizard');
    expect(reviewModeOf(d)).toBe('checklist');
    expect(isWaiting(d)).toBe(false);
    expect(attentionText(d.state)).toBeNull();
    expect(fillSteps(d.state).map((s) => s.key)).toEqual(['business', 'lines', 'documents', 'terms']);
  });

  it('under review: locked, waiting, every step shows the status except Documents', () => {
    expect(isLocked(sent.state)).toBe(true);
    expect(reviewModeOf(sent)).toBe('waiting');
    expect(isWaiting(sent)).toBe(true);
    expect(resumeStep(sent.state)).toBe('review');
    expect(shownStep('business', sent.state)).toBe('review');
    expect(shownStep('terms', sent.state)).toBe('review');
    expect(shownStep('documents', sent.state)).toBe('documents');
    expect(shownStep('business', ready().state)).toBe('business');
  });

  it('rejected: the reason view, no polling', () => {
    const d = ready({ verificationStatus: 'rejected', rejectionReason: 'CNIC is not readable', onboardingSubmittedAt: '2026-01-07T10:00:00.000Z' });
    expect(reviewModeOf(d)).toBe('rejected');
    expect(isLocked(d.state)).toBe(true);
    expect(isWaiting(d)).toBe(false);
    expect(viewOf(d)).toBe('wizard');
    expect(canUploadDocs(d.profile)).toBe(false);
  });

  it('verified: the approved view', () => {
    const d = ready({ verificationStatus: 'verified', onboardingSubmittedAt: '2026-01-07T10:00:00.000Z' });
    expect(viewOf(d)).toBe('verified');
    expect(isWaiting(d)).toBe(false);
    expect(d.state.firstListings.map((c) => firstListingPath(c.href))).toEqual(['/dashboard/listings/new']);
  });

  it('changes requested: editable again, pointing at the steps to fix', () => {
    const d = ready({}, { onboardingChanges: { message: 'Please upload a clearer CNIC', items: ['documents', 'business'], requestedAt: '2026-01-08T10:00:00.000Z' } });
    expect(isLocked(d.state)).toBe(false);
    expect(reviewModeOf(d)).toBe('checklist');
    expect(changeSteps(d.state)).toEqual(['documents', 'business']);
    expect(d.state.canSubmit).toBe(false);
    expect(stepDone(d.state, 'documents')).toBe(false);
    expect(resumeStep(d.state)).toBe('business');
    expect(attentionText(d.state)).toBe('2 steps still need attention — tap it above to fix.');
    expect(changeSteps(ready().state)).toEqual([]);
  });

  it('says "One step" for a single open step', () => {
    const d = dataOf(profile({ requestedVerticals: ['STONE'], verticals: ['STONE'], ...accepted }), { answers: STONE_ANSWERS });
    expect(attentionText(d.state)).toBe('One step still needs attention — tap it above to fix.');
  });
});

describe('business step', () => {
  const good = (over: Partial<BusinessForm> = {}): BusinessForm => ({
    businessName: 'Khan Marble Traders',
    contactName: 'Ali Raza',
    country: 'PK',
    city: 'Rawalpindi',
    marketArea: 'Misrial Road',
    phone: '0300 1234567',
    phoneKind: 'pk',
    description: '',
    website: '',
    ...over,
  });

  it('starts from the account on a first visit and from the profile afterwards', () => {
    expect(businessFormOf(dataOf(null))).toEqual(good({ businessName: '', marketArea: '', phone: '03001234567' }));
    const saved = businessFormOf(dataOf(profile({ description: 'Since 1990', website: 'https://khan.pk', phoneE164: '+971501234567', country: 'AE' })));
    expect(saved).toMatchObject({ businessName: 'Khan Marble Traders', country: 'AE', phone: '+971501234567', phoneKind: 'intl', description: 'Since 1990', website: 'https://khan.pk' });
  });

  it('suggests the country of a foreign account phone on a first visit', () => {
    const d = { profile: null, user: { name: 'Li', phone: '+8613800138000', city: null } };
    expect(businessFormOf(d)).toMatchObject({ country: 'CN', phoneKind: 'intl', phone: '+8613800138000', city: '' });
  });

  it('maps stored phones to the phone field', () => {
    expect(phoneFieldOf('+923001234567')).toEqual({ phone: '03001234567', phoneKind: 'pk' });
    expect(phoneFieldOf('923001234567')).toEqual({ phone: '03001234567', phoneKind: 'pk' });
    expect(phoneFieldOf('0300 1234567')).toEqual({ phone: '03001234567', phoneKind: 'pk' });
    expect(phoneFieldOf('971501234567')).toEqual({ phone: '+971501234567', phoneKind: 'intl' });
    expect(phoneFieldOf(null)).toEqual({ phone: '', phoneKind: 'pk' });
    expect(countryForE164('+971501234567')).toBe('AE');
    expect(countryForE164('nope')).toBeNull();
  });

  it('builds E.164 the API accepts', () => {
    expect(e164Of('0300 1234567', 'pk')).toBe('+923001234567');
    expect(e164Of('+92 300 1234567', 'pk')).toBe('+923001234567');
    expect(e164Of('051 1234567', 'pk')).toBe('+92511234567');
    expect(e164Of('+971 50 123 4567', 'intl')).toBe('+971501234567');
    for (const [phone, kind] of [['', 'pk'], ['12345', 'pk'], ['971501234567', 'intl'], ['+12', 'intl']] as const) expect(e164Of(phone, kind)).toBeNull();
    expect(E164_RE.test(e164Of('0300 1234567', 'pk')!)).toBe(true);
  });

  it('accepts a complete form and reports problems in on-screen order', () => {
    expect(validateBusiness(good())).toEqual({});
    const problems = validateBusiness(good({ businessName: ' ', city: '', marketArea: '', phone: '', website: 'not a site' }));
    expect(Object.keys(problems)).toEqual(['businessName', 'city', 'marketArea', 'phone', 'website']);
    expect(firstProblem(problems)).toBe('businessName');
    expect(problems.phone).toBe('Enter your phone / WhatsApp number');
    expect(firstProblem({})).toBeNull();
  });

  it('needs a market / area in Pakistan only', () => {
    expect(validateBusiness(good({ marketArea: '' })).marketArea).toBe('Enter your market or area');
    expect(validateBusiness(good({ country: 'AE', marketArea: '', phone: '+971501234567', phoneKind: 'intl' }))).toEqual({});
  });

  it('checks the phone for its kind and the website shape', () => {
    expect(validateBusiness(good({ phone: '123' })).phone).toBe('Enter a number like 0300 1234567');
    expect(validateBusiness(good({ phone: '0501234567', phoneKind: 'intl' })).phone).toContain('country code');
    for (const ok of ['example.com', 'https://khan-marble.pk/about', 'www.site.co.uk']) expect(validateBusiness(good({ website: ok })).website).toBeUndefined();
    for (const bad of ['example', 'two words.com', 'ftp://x.com']) expect(validateBusiness(good({ website: bad })).website).toBe('Enter a website like example.com');
  });

  it('builds the PUT /business body (trimmed, phone as E.164, no derived fields)', () => {
    const body = businessPayload(good({ businessName: '  Khan Marble Traders ', description: ' Since 1990 ', website: ' khan.pk ' }));
    expect(body).toEqual({
      businessName: 'Khan Marble Traders',
      contactName: 'Ali Raza',
      country: 'PK',
      city: 'Rawalpindi',
      marketArea: 'Misrial Road',
      phoneE164: '+923001234567',
      description: 'Since 1990',
      website: 'khan.pk',
    });
    expect(Object.keys(body)).not.toEqual(expect.arrayContaining(['currency', 'whatsappNumber']));
  });

  it('round-trips: what the API stores reads back as an unchanged form', () => {
    const form = good({ description: 'Since 1990' });
    const body = businessPayload(form);
    const stored = profile({ ...body, contactName: body.contactName, description: body.description, website: null });
    const back = businessFormOf(dataOf(stored));
    expect(sameBusiness(back, { ...form, phone: '03001234567' })).toBe(true);
    expect(sameBusiness(back, { ...back, city: 'Lahore' })).toBe(false);
    expect(sameBusiness(back, { ...back, city: `${back.city} ` })).toBe(true);
  });

  it('puts a server message next to its field', () => {
    expect(fieldForServerError('Market / area is required')).toBe('marketArea');
    expect(fieldForServerError('Enter a website like example.com')).toBe('website');
    expect(fieldForServerError('Enter the phone in international format, e.g. +923001234567')).toBe('phone');
    expect(fieldForServerError('Select a valid country')).toBe('country');
    expect(fieldForServerError('businessName is required')).toBe('businessName');
    expect(fieldForServerError('Too many saves — try again in a while.')).toBeNull();
  });
});

describe('lines step', () => {
  const titles = (rows: readonly { line: string }[]) => rows.map((r) => r.line);

  it('offers only lines the country may declare AND whose app flag is on', () => {
    expect(titles(offeredLines('PK', FLAGS, APP_ALL))).toEqual(['STONE', 'BLOCKS', 'MACHINERY', 'SERVICES', 'SUPPLIES']);
    expect(titles(offeredLines('PK', FLAGS, APP_NONE))).toEqual(['STONE']);
    expect(titles(offeredLines('PK', { blocks: false, services: false }, APP_ALL))).toEqual(['STONE', 'MACHINERY']);
    expect(titles(offeredLines('AE', FLAGS, APP_ALL))).toEqual(['BLOCKS', 'MACHINERY', 'SUPPLIES']);
    expect(titles(offeredLines('AE', FLAGS, { ...APP_NONE, machinery: true }))).toEqual(['MACHINERY']);
  });

  it('keeps a line the seller already declared even when its app flag is off', () => {
    expect(titles(offeredLines('PK', FLAGS, APP_NONE, ['MACHINERY']))).toEqual(['STONE', 'MACHINERY']);
    // …but never one the API would refuse for the country.
    expect(titles(offeredLines('AE', FLAGS, APP_NONE, ['STONE']))).toEqual([]);
  });

  it('reads the saved declaration and drops lines that no longer apply to the country', () => {
    const d = dataOf(profile({ country: 'AE', requestedVerticals: ['STONE', 'MACHINERY'] }), { answers: { MACHINERY: { condition: 'new' } } });
    expect(linesFormOf(d)).toEqual({ selected: ['MACHINERY'], answers: { MACHINERY: { condition: 'new' } } });
    expect(linesFormOf(dataOf(null))).toEqual({ selected: [], answers: {} });
  });

  it('toggles lines and sets / clears answers', () => {
    let form: LinesForm = { selected: [], answers: {} };
    form = toggleLine(form, 'MACHINERY');
    form = toggleLine(form, 'STONE');
    expect(form.selected).toEqual(['MACHINERY', 'STONE']);
    form = setAnswer(form, 'STONE', 'productTypes', ['slabs', 'tiles']);
    form = setAnswer(form, 'MACHINERY', 'brands', 'Breton');
    form = setAnswer(form, 'MACHINERY', 'brands', '');
    form = setAnswer(form, 'STONE', 'furniture', undefined);
    expect(form.answers).toEqual({ STONE: { productTypes: ['slabs', 'tiles'] }, MACHINERY: {} });
    expect(toggleLine(form, 'STONE').selected).toEqual(['MACHINERY']);
  });

  it('asks for a line and for every required answer, in the API’s words', () => {
    expect(validateLines({ selected: [], answers: {} })).toBe('Choose at least one thing you sell.');
    expect(validateLines({ selected: ['STONE'], answers: {} })).toBe('Stone: What do you stock?');
    expect(validateLines({ selected: ['MACHINERY', 'STONE'], answers: STONE_ANSWERS })).toBe('Machinery: New or used machines?');
    expect(validateLines({ selected: ['STONE'], answers: { STONE: { productTypes: ['not-a-type'] } } })).toBe('Stone: What do you stock?');
    expect(validateLines({ selected: ['STONE', 'MACHINERY'], answers: { ...STONE_ANSWERS, MACHINERY: { condition: 'both' } } })).toBeNull();
  });

  it('every line can be completed from its own questions', () => {
    for (const l of Object.values(ONBOARDING_LINES)) {
      let form: LinesForm = { selected: [l.line], answers: {} };
      for (const q of l.questions.filter((x) => x.required)) {
        const first = q.options?.[0]?.value ?? 'x';
        form = setAnswer(form, l.line, q.key, q.kind === 'multi' ? [first] : first);
      }
      expect(validateLines(form)).toBeNull();
      expect(missingAnswers(l.line, linesPayload(form).answers[l.line])).toEqual([]);
    }
  });

  it('builds the PUT /lines body: ticked lines only, answers cleaned', () => {
    const form: LinesForm = {
      selected: ['MACHINERY', 'STONE'],
      answers: {
        STONE: { productTypes: ['tiles', 'slabs', 'bogus'], furniture: 'yes' },
        MACHINERY: { condition: 'both', brands: '  Breton,   Pedrini ' },
        BLOCKS: { direction: 'export' },
      },
    };
    const body = linesPayload(form);
    expect(body.lines).toEqual(['STONE', 'MACHINERY']);
    expect(body.answers).toEqual({
      STONE: { productTypes: ['tiles', 'slabs'], furniture: 'yes' },
      MACHINERY: { condition: 'both', brands: 'Breton, Pedrini' },
    });
    // What the API keeps (`cleanLineAnswers`) is exactly what was sent.
    for (const l of body.lines) expect(cleanLineAnswers(l, body.answers[l])).toEqual(body.answers[l]);
  });

  it('round-trips through the API and compares forms by what would be sent', () => {
    const form: LinesForm = { selected: ['STONE'], answers: { STONE: { productTypes: ['slabs'] }, BLOCKS: { direction: 'export' } } };
    const body = linesPayload(form);
    const back = linesFormOf(dataOf(profile({ requestedVerticals: body.lines, verticals: body.lines }), { answers: body.answers }));
    expect(sameLines(back, form)).toBe(true);
    expect(sameLines(back, toggleLine(form, 'MACHINERY'))).toBe(false);
    expect(sameLines(back, setAnswer(form, 'STONE', 'productTypes', ['slabs', 'tiles']))).toBe(false);
  });
});

describe('documents step', () => {
  it('lists the kinds a country is asked for, with their tags', () => {
    expect(documentRows('PK', []).map((r) => [r.kind, r.tag])).toEqual([
      ['cnic_front', 'Option 1'],
      ['cnic_back', 'Option 1'],
      ['ntn', 'Option 2'],
      ['shop_photo', 'Optional'],
      ['other', 'Optional'],
    ]);
    expect(documentRows('AE', []).map((r) => [r.kind, r.tag])).toEqual([
      ['business_registration', 'Required'],
      ['shop_photo', 'Optional'],
      ['other', 'Optional'],
    ]);
    expect(docTag(null, 'ntn')).toBe('Option 2');
  });

  it('groups files by kind and knows when a kind is full (rejected files do not count)', () => {
    const docs = [doc({ id: '1' }), doc({ id: '2' }), doc({ id: '3', status: 'rejected' }), doc({ id: '4', kind: 'shop_photo', mime: 'image/jpeg' })];
    const rows = documentRows('PK', docs);
    const ntn = rows.find((r) => r.kind === 'ntn')!;
    expect(ntn.docs.map((d) => d.id)).toEqual(['1', '2', '3']);
    expect(ntn.full).toBe(false);
    expect(documentRows('PK', [...docs, doc({ id: '5' })]).find((r) => r.kind === 'ntn')!.full).toBe(true);
    expect(rows.find((r) => r.kind === 'shop_photo')!.docs).toHaveLength(1);
    expect(DOCUMENT_LIMITS.perKind).toBe(3);
  });

  it('refuses files the API would refuse', () => {
    expect(fileProblem({ mimeType: 'image/jpeg', bytes: 2_000_000 })).toBeNull();
    expect(fileProblem({ mimeType: 'application/pdf', bytes: null })).toBeNull();
    expect(fileProblem({ mimeType: 'IMAGE/HEIC' })).toBeNull();
    expect(fileProblem({ mimeType: 'image/jpeg', bytes: DOCUMENT_LIMITS.maxBytes + 1 })).toBe('File is larger than 10 MB');
    expect(fileProblem({ mimeType: 'video/mp4', bytes: 10 })).toBe('Upload a photo (JPG, PNG) or a PDF');
    expect(fileProblem({ mimeType: 'application/msword' })).toBe('Upload a photo (JPG, PNG) or a PDF');
  });

  it('uploads while pending (also after sending); removes only waiting files before sending', () => {
    expect(canUploadDocs(profile())).toBe(true);
    expect(canUploadDocs(profile({ verificationStatus: 'verified' }))).toBe(false);
    expect(canUploadDocs(null)).toBe(false);
    expect(canRemoveDoc(doc(), false)).toBe(true);
    expect(canRemoveDoc(doc(), true)).toBe(false);
    expect(canRemoveDoc(doc({ status: 'accepted' }), false)).toBe(false);
    expect(canRemoveDoc(doc({ status: 'rejected' }), false)).toBe(false);
  });

  it('names temporary copies safely and formats sizes', () => {
    expect(tempFileName(doc({ id: 'abc123' }))).toBe('sm-doc-abc123.pdf');
    expect(tempFileName(doc({ id: '../x/y', mime: 'image/jpeg' }))).toBe('sm-doc-xy.jpg');
    expect(formatBytes(120_000)).toBe('117 KB');
    expect(formatBytes(2_621_440)).toBe('2.5 MB');
    expect(formatBytes(0)).toBe('');
    expect(formatBytes(null)).toBe('');
  });
});

describe('terms step', () => {
  it('shows the Seller Terms plus the terms of each declared terms line', () => {
    expect(termsBlocks([]).map((b) => b.key)).toEqual(['seller']);
    const blocks = termsBlocks(['MACHINERY', 'SUPPLIES']);
    expect(blocks.map((b) => [b.title, b.version])).toEqual([
      [SELLER_TERMS.title, SELLER_TERMS.version],
      [LINE_TERMS.MACHINERY.title, LINE_TERMS.MACHINERY.version],
      [LINE_TERMS.SUPPLIES.title, LINE_TERMS.SUPPLIES.version],
    ]);
    expect(blocks.every((b) => b.points.length > 0)).toBe(true);
  });

  it('words the acceptance for what is being accepted', () => {
    expect(termsAcceptLabel([])).toBe(`I have read and accept the ${SELLER_TERMS.title}.`);
    expect(termsAcceptLabel(['MACHINERY', 'BLOCKS'])).toBe(`I have read and accept the ${SELLER_TERMS.title} and the ${LINE_TERMS.MACHINERY.title}, ${LINE_TERMS.BLOCKS.title}.`);
  });

  it('follows the API: terms count as done only for the current versions of every declared line', () => {
    const machinery = profile({ requestedVerticals: ['MACHINERY'], verticals: ['MACHINERY'], ...accepted });
    const answers = { MACHINERY: { condition: 'new' } };
    const before = dataOf(machinery, { answers });
    expect(before.state.termsLines).toEqual(['MACHINERY']);
    expect(stepDone(before.state, 'terms')).toBe(false);
    const after = dataOf({ ...machinery, lineTerms: [{ line: 'MACHINERY', version: LINE_TERMS.MACHINERY.version, acceptedAt: '2026-01-06T10:00:00.000Z' }] }, { answers });
    expect(stepDone(after.state, 'terms')).toBe(true);
  });
});

describe('first listings after verification', () => {
  it('maps every line’s first-listing link to an app screen', () => {
    for (const l of Object.values(ONBOARDING_LINES)) expect(firstListingPath(l.firstListing.href)).toBe(l.firstListing.href);
    expect(firstListingPath('/dashboard/supplies/new?id=abc')).toBe('/dashboard/supplies/new?id=abc');
    expect(firstListingPath('/somewhere/else')).toBeNull();
  });
});
