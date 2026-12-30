import { AVAILABILITY, FIXER_LIMITS, LANGUAGES, RATE_UNITS, SERVICE_TYPES, SUBCATEGORIES, subcategoryKeys } from '@shared/fixers-schema';
import { SERVICE_FORM_RULES, profileFormProblems, rateUnitChoices } from '@shared/fixers-schema/form-rules';

import {
  availabilityOptions,
  canSubmitProfile,
  emptyProfileForm,
  goLiveChecklist,
  isLive,
  languageOptions,
  listOf,
  profileFormFromRow,
  profilePayload,
  profileState,
  rateUnitOptions,
  ruleOf,
  sameProfileForm,
  savedMessage,
  serviceTypeOptions,
  specialitiesOf,
  specialityOptions,
  typeChangeWarning,
  validateProfile,
  withServiceType,
  type ProfileForm,
} from './profile-model';
import type { FixerItem, MyFixer } from './types';

const item = (over: Partial<FixerItem> = {}): FixerItem => ({ id: 'i1', speciality: 'flooring', title: 'Lobby', status: 'approved', sortOrder: 0, media: [], ...over });

const fixer = (over: Partial<MyFixer> = {}): MyFixer => ({
  id: 'f1',
  serviceType: 'fixing_installation',
  specialities: ['flooring', 'stairs'],
  displayName: 'Ustad Rafiq',
  teamName: null,
  intro: 'Thirty years of floors.',
  experienceYears: 30,
  teamSize: 4,
  languages: ['Urdu', 'Punjabi'],
  cities: ['Rawalpindi', 'Islamabad'],
  areas: ['Bahria Town'],
  rateMin: 60,
  rateMax: 90,
  rateUnit: 'per_sqft',
  materialsNote: null,
  availability: 'available',
  availableFrom: '2027-01-05T00:00:00.000Z',
  status: 'draft',
  rejectionReason: null,
  approvedItems: 0,
  changesPending: false,
  ratingAvg: null,
  ratingCount: 0,
  jobsDone: 0,
  media: [],
  items: [],
  ...over,
});

const valid = (over: Partial<ProfileForm> = {}): ProfileForm => ({ ...emptyProfileForm(), displayName: 'Ustad Rafiq', cities: 'Lahore', specialities: ['flooring'], ...over });

describe('service types and specialities', () => {
  it.each(SERVICE_TYPES)('%s offers only its own sub-categories', (type) => {
    const everyKey = [...new Set(Object.values(SUBCATEGORIES).flatMap((list) => list.map((s) => s.key)))];
    const form = { ...emptyProfileForm(), serviceType: type, specialities: everyKey };
    expect(specialitiesOf(form)).toEqual(subcategoryKeys(type));
    expect(profilePayload(form).specialities).toEqual(subcategoryKeys(type));
    // one of its own keys is enough to pass
    const one = valid({ serviceType: type, specialities: [subcategoryKeys(type)[0]!] });
    expect(validateProfile(one)).toEqual({});
  });

  it('a speciality of another type does not count', () => {
    const form = valid({ serviceType: 'transport_crane', specialities: ['flooring'] });
    expect(validateProfile(form).specialities).toBe('Tick at least one speciality.');
    expect(profilePayload(form).specialities).toEqual([]);
  });

  it('changing the type clears the specialities; the same type keeps them', () => {
    const form = valid({ specialities: ['flooring', 'stairs'] });
    expect(withServiceType(form, 'polishing_restoration')).toEqual({ ...form, serviceType: 'polishing_restoration', specialities: [] });
    expect(withServiceType(form, form.serviceType)).toBe(form);
  });
});

describe('validation', () => {
  it('the empty form asks for name, city and speciality (web messages)', () => {
    expect(validateProfile(emptyProfileForm())).toEqual({ displayName: 'Enter your display name.', specialities: 'Tick at least one speciality.', cities: 'Add at least one city.' });
  });

  it('limits come from the shared schema', () => {
    const cities = Array.from({ length: FIXER_LIMITS.maxCities + 1 }, (_, i) => `City ${i}`).join(', ');
    expect(validateProfile(valid({ cities })).cities).toBeDefined();
    expect(validateProfile(valid({ cities: cities.split(', ').slice(1).join(', ') })).cities).toBeUndefined();
    const areas = Array.from({ length: FIXER_LIMITS.maxAreas + 1 }, (_, i) => `Area ${i}`).join('\n');
    expect(validateProfile(valid({ areas })).areas).toBeDefined();
    expect(validateProfile(valid({ displayName: 'x'.repeat(FIXER_LIMITS.displayNameMax + 1) })).displayName).toBeDefined();
    expect(validateProfile(valid({ intro: 'x'.repeat(FIXER_LIMITS.introMax + 1) })).intro).toBeDefined();
    expect(validateProfile(valid({ intro: 'x'.repeat(FIXER_LIMITS.introMax) })).intro).toBeUndefined();
  });

  it('numbers are whole and inside the API ranges', () => {
    expect(validateProfile(valid({ experienceYears: '0', teamSize: '1', rateMin: '60', rateMax: '90' }))).toEqual({});
    expect(validateProfile(valid({ experienceYears: '2.5' })).experienceYears).toBeDefined();
    expect(validateProfile(valid({ experienceYears: '61' })).experienceYears).toBeDefined();
    expect(validateProfile(valid({ teamSize: '0' })).teamSize).toBeDefined();
    expect(validateProfile(valid({ rateMin: '0' })).rateMin).toBeDefined();
    expect(validateProfile(valid({ rateMin: 'abc' })).rateMin).toBeDefined();
    expect(validateProfile(valid({ rateMin: '90', rateMax: '60' })).rateMax).toBe('"Rate to" must be at least "Rate from".');
    expect(validateProfile(valid({ rateMin: '90', rateMax: '90' }))).toEqual({});
  });

  it('enums and the date', () => {
    for (const unit of RATE_UNITS) expect(validateProfile(valid({ rateUnit: unit }))).toEqual({});
    for (const a of AVAILABILITY) expect(validateProfile(valid({ availability: a }))).toEqual({});
    expect(validateProfile(valid({ rateUnit: 'per_hour' })).rateUnit).toBeDefined();
    expect(validateProfile(valid({ availability: 'maybe' })).availability).toBeDefined();
    expect(validateProfile(valid({ serviceType: 'plumbing', specialities: [] })).serviceType).toBeDefined();
    expect(validateProfile(valid({ availableFrom: '2027-01-15' }))).toEqual({});
    expect(validateProfile(valid({ availableFrom: '15/01/2027' })).availableFrom).toBeDefined();
    expect(validateProfile(valid({ availableFrom: '2027-02-30' })).availableFrom).toBeDefined();
  });
});

describe('payload', () => {
  it('is the web form body: trimmed text, nulls for blanks, lists split on commas and lines', () => {
    const form = valid({
      displayName: '  Ustad Rafiq ',
      teamName: ' ',
      intro: ' Floors ',
      experienceYears: '30',
      teamSize: '',
      languages: ['English', 'Urdu', 'Klingon'],
      cities: 'Rawalpindi, Islamabad\nRawalpindi',
      areas: '',
      rateMin: '60',
      rateMax: '',
      materialsNote: '',
      availableFrom: '',
    });
    expect(profilePayload(form)).toEqual({
      serviceType: 'fixing_installation',
      specialities: ['flooring'],
      displayName: 'Ustad Rafiq',
      teamName: null,
      intro: 'Floors',
      experienceYears: 30,
      teamSize: null,
      languages: ['Urdu', 'English'],
      cities: ['Rawalpindi', 'Islamabad'],
      areas: [],
      rateMin: 60,
      rateMax: null,
      rateUnit: 'per_sqft',
      materialsNote: null,
      availability: 'available',
      availableFrom: null,
    });
    expect(profilePayload(form).languages.every((l) => (LANGUAGES as readonly string[]).includes(l))).toBe(true);
  });

  it('row → form → payload keeps what the API stored', () => {
    const row = fixer();
    const form = profileFormFromRow(row);
    expect(form.availableFrom).toBe('2027-01-05');
    expect(validateProfile(form)).toEqual({});
    const body = profilePayload(form);
    expect(body).toMatchObject({
      serviceType: row.serviceType,
      specialities: row.specialities,
      displayName: row.displayName,
      teamName: null,
      intro: row.intro,
      experienceYears: 30,
      teamSize: 4,
      languages: row.languages,
      cities: row.cities,
      areas: row.areas,
      rateMin: 60,
      rateMax: 90,
      availableFrom: '2027-01-05',
    });
    expect(sameProfileForm(form, profileFormFromRow(row))).toBe(true);
    expect(sameProfileForm(form, { ...form, intro: 'Other' })).toBe(false);
    // whitespace alone is not a change
    expect(sameProfileForm(form, { ...form, cities: ' Rawalpindi ,Islamabad ' })).toBe(true);
  });

  it('listOf', () => {
    expect(listOf(' a, b\n\nc ,a')).toEqual(['a', 'b', 'c']);
    expect(listOf('')).toEqual([]);
  });
});

describe('type change warning and save message', () => {
  it('warns only when the type changes and there are portfolio items', () => {
    expect(typeChangeWarning(null, 'other')).toBeNull();
    expect(typeChangeWarning(fixer(), 'other')).toBeNull();
    expect(typeChangeWarning(fixer({ items: [item()] }), 'fixing_installation')).toBeNull();
    expect(typeChangeWarning(fixer({ items: [item()] }), 'other')).toContain('your 1 portfolio item but');
    expect(typeChangeWarning(fixer({ items: [item(), item({ id: 'i2' })] }), 'other')).toContain('your 2 portfolio items but');
  });

  it('save message follows the web', () => {
    expect(savedMessage(true, null)).toBe('Profile created — add your photo and portfolio next.');
    expect(savedMessage(false, 'active')).toBe('Saved — StoneMarket will review the change; your page stays live.');
    expect(savedMessage(false, 'draft')).toBe('Saved.');
  });
});

describe('where the provider stands', () => {
  it('live needs an approved profile AND enough approved items', () => {
    const need = FIXER_LIMITS.minApprovedItems;
    expect(isLive(null)).toBe(false);
    expect(isLive(fixer({ status: 'active', approvedItems: need - 1 }))).toBe(false);
    expect(isLive(fixer({ status: 'active', approvedItems: need }))).toBe(true);
    expect(isLive(fixer({ status: 'pending_review', approvedItems: need }))).toBe(false);
  });

  it('state per status', () => {
    expect(profileState(null).key).toBe('none');
    expect(profileState(fixer()).key).toBe('draft');
    expect(profileState(fixer({ status: 'pending_review' })).key).toBe('pending');
    expect(profileState(fixer({ status: 'active' })).key).toBe('approved');
    expect(profileState(fixer({ status: 'active', approvedItems: FIXER_LIMITS.minApprovedItems }))).toMatchObject({ key: 'live', label: 'Live', tone: 'success' });
    expect(profileState(fixer({ status: 'rejected', rejectionReason: 'Blurry photos' })).message).toBe('Rejected: Blurry photos');
    expect(profileState(fixer({ status: 'suspended' })).tone).toBe('danger');
  });

  it('only a draft or rejected profile can be submitted', () => {
    expect(canSubmitProfile(null)).toBe(false);
    expect(canSubmitProfile(fixer())).toBe(true);
    expect(canSubmitProfile(fixer({ status: 'rejected' }))).toBe(true);
    expect(canSubmitProfile(fixer({ status: 'pending_review' }))).toBe(false);
    expect(canSubmitProfile(fixer({ status: 'active' }))).toBe(false);
  });

  it('checklist', () => {
    expect(goLiveChecklist(null).map((s) => s.done)).toEqual([false, false, false, false]);
    expect(goLiveChecklist(fixer()).map((s) => s.done)).toEqual([true, false, false, false]);
    expect(goLiveChecklist(fixer({ status: 'pending_review' })).map((s) => s.done)).toEqual([true, true, false, false]);
    expect(goLiveChecklist(fixer({ status: 'active', approvedItems: FIXER_LIMITS.minApprovedItems, items: [item()] })).every((s) => s.done)).toBe(true);
  });
});

describe('the service type drives the form (shared form rules)', () => {
  it.each(SERVICE_TYPES)('%s: rate units, hidden fields and the body follow `SERVICE_FORM_RULES`', (type) => {
    const rule = SERVICE_FORM_RULES[type];
    const form = withServiceType(valid({ serviceType: 'other', rateUnit: 'per_sqft' }), type);
    expect(ruleOf(form)).toBe(rule);
    expect(rateUnitOptions(form).map((o) => o.value)).toEqual([...rule.rateUnits]);
    expect((rule.rateUnits as readonly string[]).includes(form.rateUnit)).toBe(true);
    const typed = { ...form, specialities: subcategoryKeys(type).slice(0, 1), teamSize: '4', materialsNote: 'Adhesive extra' };
    expect(validateProfile(typed)).toEqual({});
    const body = profilePayload(typed);
    // A hidden field is not sent, so the profile keeps what an older form saved.
    expect('teamSize' in body).toBe(rule.teamSize !== 'hidden');
    expect('materialsNote' in body).toBe(rule.materials !== 'hidden');
    expect(Object.keys(profileFormProblems({ ...typed, cities: listOf(typed.cities) }))).toEqual([]);
  });

  it('flags what the shared check flags', () => {
    const form = emptyProfileForm();
    const shared = profileFormProblems({ ...form, cities: listOf(form.cities) });
    for (const key of Object.keys(shared)) expect(validateProfile(form)[key as keyof ProfileForm]).toBeDefined();
  });

  it('a rate unit the new type does not offer becomes the type default; an offered one stays', () => {
    const form = valid({ rateUnit: 'per_sqft' });
    expect(withServiceType(form, 'transport_crane').rateUnit).toBe(SERVICE_FORM_RULES.transport_crane.defaultRateUnit);
    expect(withServiceType(valid({ rateUnit: 'per_day' }), 'transport_crane').rateUnit).toBe('per_day');
  });

  it('back on the saved type the saved specialities return and its unit stays selectable', () => {
    const saved = { serviceType: 'transport_crane', specialities: [subcategoryKeys('transport_crane')[0]!], rateUnit: 'per_sqft' };
    const away = withServiceType(profileFormFromRow(fixer(saved)), 'fixing_installation', saved);
    expect(away.specialities).toEqual([]);
    const back = withServiceType(away, 'transport_crane', saved);
    expect(back.specialities).toEqual(saved.specialities);
    expect(back.rateUnit).toBe('per_sqft');
    expect(rateUnitOptions(back, saved).map((o) => o.value)).toEqual(rateUnitChoices('transport_crane', 'per_sqft'));
    expect(rateUnitOptions(away, saved).map((o) => o.value)).toEqual([...SERVICE_FORM_RULES.fixing_installation.rateUnits]);
  });

  it('a hidden field is not validated', () => {
    expect(validateProfile(valid({ serviceType: 'design_consultation', specialities: subcategoryKeys('design_consultation').slice(0, 1), rateUnit: 'per_job', teamSize: '0', materialsNote: 'x'.repeat(600) }))).toEqual({});
  });

  it('options are the shared lists', () => {
    expect(serviceTypeOptions.map((o) => o.value)).toEqual([...SERVICE_TYPES]);
    expect(languageOptions.map((o) => o.value)).toEqual([...LANGUAGES]);
    expect(availabilityOptions.map((o) => o.value)).toEqual([...AVAILABILITY]);
    for (const type of SERVICE_TYPES) expect(specialityOptions({ serviceType: type }).map((o) => o.value)).toEqual(subcategoryKeys(type));
    for (const unit of RATE_UNITS) expect(SERVICE_TYPES.some((t) => rateUnitOptions({ serviceType: t }).some((o) => o.value === unit))).toBe(true);
  });
});
