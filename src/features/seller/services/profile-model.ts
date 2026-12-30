/**
 * Provider profile form ↔ `PUT /api/fixers/me` — pure (tested in
 * profile-model.test.ts). Fields, messages and rules are the seller web app's
 * profile page (`dashboard/services/profile/page.tsx`) plus the API's own
 * limits (`profileBody` in fixers.controller.ts), so a mistake is caught before
 * the request.
 */
import {
  AVAILABILITY,
  AVAILABILITY_LABELS,
  FIXER_LIMITS,
  FIXER_STATUS_LABELS,
  LANGUAGES,
  RATE_UNITS,
  RATE_UNIT_LABELS,
  SERVICE_TYPES,
  SERVICE_TYPE_HINTS,
  SERVICE_TYPE_LABELS,
  subcategoriesFor,
  subcategoryKeys,
  type FixerStatus,
  type RateUnit,
} from '@shared/fixers-schema';
import { rateUnitChoices, serviceFormRule, type ServiceFormRule } from '@shared/fixers-schema/form-rules';

import { numText, textOrNull, toInt } from '../kit/format';
import type { MyFixer } from './types';

export interface ProfileForm {
  serviceType: string;
  specialities: string[];
  displayName: string;
  teamName: string;
  intro: string;
  experienceYears: string;
  teamSize: string;
  languages: string[];
  /** Comma- or line-separated, as on the web. */
  cities: string;
  areas: string;
  rateMin: string;
  rateMax: string;
  rateUnit: string;
  materialsNote: string;
  availability: string;
  /** YYYY-MM-DD or empty. */
  availableFrom: string;
}

export type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

/** API limits that have no constant in the shared schema (`profileBody` in fixers.controller.ts). */
export const PROFILE_LIMITS = { teamNameMax: 80, materialsNoteMax: 500, experienceMax: 60, teamSizeMax: 200, rateMax: 10_000_000 } as const;

export const emptyProfileForm = (): ProfileForm => ({
  serviceType: 'fixing_installation',
  specialities: [],
  displayName: '',
  teamName: '',
  intro: '',
  experienceYears: '',
  teamSize: '',
  languages: ['Urdu'],
  cities: '',
  areas: '',
  rateMin: '',
  rateMax: '',
  rateUnit: 'per_sqft',
  materialsNote: '',
  availability: 'available',
  availableFrom: '',
});

export const profileFormFromRow = (f: MyFixer): ProfileForm => ({
  serviceType: f.serviceType,
  specialities: [...(f.specialities ?? [])],
  displayName: f.displayName ?? '',
  teamName: f.teamName ?? '',
  intro: f.intro ?? '',
  experienceYears: numText(f.experienceYears),
  teamSize: numText(f.teamSize),
  languages: [...(f.languages ?? [])],
  cities: (f.cities ?? []).join(', '),
  areas: (f.areas ?? []).join(', '),
  rateMin: numText(f.rateMin),
  rateMax: numText(f.rateMax),
  rateUnit: f.rateUnit || 'per_sqft',
  materialsNote: f.materialsNote ?? '',
  availability: f.availability || 'available',
  availableFrom: f.availableFrom ? f.availableFrom.slice(0, 10) : '',
});

/** "Rawalpindi, Islamabad" → ["Rawalpindi", "Islamabad"] (unique, trimmed). */
export const listOf = (text: string): string[] => [
  ...new Set(
    text
      .split(/[,\n]/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];

/** What the service type shows and how it charges (`SERVICE_FORM_RULES`, shared with the web form). */
export const ruleOf = (form: Pick<ProfileForm, 'serviceType'>): ServiceFormRule => serviceFormRule(form.serviceType);

/** The profile as last saved: back on its type the saved specialities return, and its rate unit stays selectable. */
export type SavedProfile = Pick<MyFixer, 'serviceType' | 'specialities' | 'rateUnit'>;

/**
 * Picking another service type: the specialities belong to the type, so they
 * are cleared (back on the saved type the saved ones return); a rate unit the
 * new type does not offer becomes the type's own (transport / design never
 * charge per sq ft).
 */
export const withServiceType = (form: ProfileForm, serviceType: string, saved?: SavedProfile | null): ProfileForm => {
  if (serviceType === form.serviceType) return form;
  const own = saved && saved.serviceType === serviceType ? saved : null;
  const units = rateUnitChoices(serviceType, own?.rateUnit ?? null);
  return {
    ...form,
    serviceType,
    specialities: own ? [...own.specialities] : [],
    rateUnit: units.includes(form.rateUnit as RateUnit) ? form.rateUnit : serviceFormRule(serviceType).defaultRateUnit,
  };
};

export const serviceTypeOptions = SERVICE_TYPES.map((t) => ({ value: t as string, label: SERVICE_TYPE_LABELS[t], description: SERVICE_TYPE_HINTS[t] }));
export const specialityOptions = (form: Pick<ProfileForm, 'serviceType'>): { value: string; label: string }[] => subcategoriesFor(form.serviceType).map((s) => ({ value: s.key, label: s.label }));
export const languageOptions = LANGUAGES.map((l) => ({ value: l as string, label: l as string }));
export const availabilityOptions = AVAILABILITY.map((a) => ({ value: a as string, label: AVAILABILITY_LABELS[a] }));
/** "Per" options for the form's type, plus the saved unit while the form is on the saved type. */
export const rateUnitOptions = (form: Pick<ProfileForm, 'serviceType'>, saved?: SavedProfile | null): { value: string; label: string }[] =>
  rateUnitChoices(form.serviceType, saved && saved.serviceType === form.serviceType ? saved.rateUnit : null).map((u) => ({ value: u as string, label: RATE_UNIT_LABELS[u] }));

/** Only keys of the form's own type, in the schema's order. */
export const specialitiesOf = (form: Pick<ProfileForm, 'serviceType' | 'specialities'>): string[] => subcategoryKeys(form.serviceType).filter((k) => form.specialities.includes(k));

const validDay = (text: string): boolean => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
};

const wholeProblem = (text: string, min: number, max: number, what: string): string | null => {
  if (!text.trim()) return null;
  const n = toInt(text);
  if (n === null) return `${what} must be a whole number.`;
  if (n < min) return `${what} must be at least ${min}.`;
  if (n > max) return `${what} is too large.`;
  return null;
};

export const validateProfile = (form: ProfileForm): ProfileErrors => {
  const e: ProfileErrors = {};
  if (!(SERVICE_TYPES as readonly string[]).includes(form.serviceType)) e.serviceType = 'Choose a service type.';
  if (!form.displayName.trim()) e.displayName = 'Enter your display name.';
  else if (form.displayName.trim().length > FIXER_LIMITS.displayNameMax) e.displayName = `Keep the name under ${FIXER_LIMITS.displayNameMax} characters.`;
  if (!specialitiesOf(form).length) e.specialities = 'Tick at least one speciality.';
  const cities = listOf(form.cities);
  if (!cities.length) e.cities = 'Add at least one city.';
  else if (cities.length > FIXER_LIMITS.maxCities) e.cities = `Up to ${FIXER_LIMITS.maxCities} cities.`;
  if (listOf(form.areas).length > FIXER_LIMITS.maxAreas) e.areas = `Up to ${FIXER_LIMITS.maxAreas} areas.`;
  if (form.teamName.trim().length > PROFILE_LIMITS.teamNameMax) e.teamName = `Keep the team name under ${PROFILE_LIMITS.teamNameMax} characters.`;
  if (form.intro.trim().length > FIXER_LIMITS.introMax) e.intro = `Keep the intro under ${FIXER_LIMITS.introMax} characters.`;
  const rule = ruleOf(form);
  if (rule.materials === 'required' && !form.materialsNote.trim()) e.materialsNote = `Enter the ${rule.materialsLabel.toLowerCase()}.`;
  else if (rule.materials !== 'hidden' && form.materialsNote.trim().length > PROFILE_LIMITS.materialsNoteMax) e.materialsNote = `Keep the note under ${PROFILE_LIMITS.materialsNoteMax} characters.`;
  const years = wholeProblem(form.experienceYears, 0, PROFILE_LIMITS.experienceMax, 'Years of experience');
  if (years) e.experienceYears = years;
  const team = rule.teamSize === 'hidden' ? null : wholeProblem(form.teamSize, 1, PROFILE_LIMITS.teamSizeMax, 'Team size');
  if (team) e.teamSize = team;
  else if (rule.teamSize === 'required' && !form.teamSize.trim()) e.teamSize = 'Enter your team size.';
  const from = wholeProblem(form.rateMin, 1, PROFILE_LIMITS.rateMax, 'The rate');
  if (from) e.rateMin = from;
  const to = wholeProblem(form.rateMax, 1, PROFILE_LIMITS.rateMax, 'The rate');
  if (to) e.rateMax = to;
  const min = toInt(form.rateMin);
  const max = toInt(form.rateMax);
  if (!from && !to && min !== null && max !== null && max < min) e.rateMax = '"Rate to" must be at least "Rate from".';
  if (!(RATE_UNITS as readonly string[]).includes(form.rateUnit)) e.rateUnit = 'Choose what the rate is per.';
  if (!(AVAILABILITY as readonly string[]).includes(form.availability)) e.availability = 'Choose your availability.';
  if (form.availableFrom.trim() && !validDay(form.availableFrom.trim())) e.availableFrom = 'Write the date as YYYY-MM-DD, e.g. 2027-01-15.';
  return e;
};

export const firstError = (errors: Record<string, string | undefined>): string | null => Object.values(errors).find((m): m is string => !!m) ?? null;

export interface ProfilePayload {
  serviceType: string;
  specialities: string[];
  displayName: string;
  teamName: string | null;
  intro: string | null;
  experienceYears: number | null;
  /** Left out while the service type hides the field, so the saved value is kept — as the web form does. */
  teamSize?: number | null;
  languages: string[];
  cities: string[];
  areas: string[];
  rateMin: number | null;
  rateMax: number | null;
  rateUnit: string;
  /** Left out while the service type hides the field. */
  materialsNote?: string | null;
  availability: string;
  availableFrom: string | null;
}

/** The body of `PUT /api/fixers/me` — the web form's body, field for field. */
export const profilePayload = (form: ProfileForm): ProfilePayload => {
  const rule = ruleOf(form);
  return {
    serviceType: form.serviceType,
    specialities: specialitiesOf(form),
    displayName: form.displayName.trim(),
    teamName: textOrNull(form.teamName),
    intro: textOrNull(form.intro),
    experienceYears: toInt(form.experienceYears),
    ...(rule.teamSize !== 'hidden' ? { teamSize: toInt(form.teamSize) } : {}),
    languages: (LANGUAGES as readonly string[]).filter((l) => form.languages.includes(l)),
    cities: listOf(form.cities),
    areas: listOf(form.areas),
    rateMin: toInt(form.rateMin),
    rateMax: toInt(form.rateMax),
    rateUnit: form.rateUnit,
    ...(rule.materials !== 'hidden' ? { materialsNote: textOrNull(form.materialsNote) } : {}),
    availability: form.availability,
    availableFrom: form.availableFrom.trim() || null,
  };
};

export const sameProfileForm = (a: ProfileForm, b: ProfileForm): boolean => JSON.stringify(profilePayload(a)) === JSON.stringify(profilePayload(b));

/**
 * Changing the service type keeps the portfolio but sends every item back to
 * review with its category cleared (`upsertMyFixer`). The web's wording; null
 * when nothing would be reset.
 */
export const typeChangeWarning = (fixer: Pick<MyFixer, 'serviceType' | 'items'> | null, serviceType: string): string | null => {
  const n = fixer?.items.length ?? 0;
  if (!fixer || !n || serviceType === fixer.serviceType) return null;
  return `Changing the type keeps your ${n} portfolio item${n === 1 ? '' : 's'} but sends them back to review — re-tag each one under the new type from the Portfolio page.`;
};

/** The toast after a save (web wording). */
export const savedMessage = (wasNew: boolean, status: FixerStatus | null | undefined): string =>
  wasNew ? 'Profile created — add your photo and portfolio next.' : status === 'active' ? 'Saved — StoneMarket will review the change; your page stays live.' : 'Saved.';

// ---------- Where the provider stands (services home) ----------

/** Live = profile approved AND enough approved portfolio items (`LIVE_WHERE` in the API). */
export const isLive = (f: Pick<MyFixer, 'status' | 'approvedItems'> | null | undefined): boolean => !!f && f.status === 'active' && f.approvedItems >= FIXER_LIMITS.minApprovedItems;

export const canSubmitProfile = (f: Pick<MyFixer, 'status'> | null | undefined): boolean => !!f && (f.status === 'draft' || f.status === 'rejected');

export type ProfileStateKey = 'none' | 'draft' | 'pending' | 'approved' | 'live' | 'rejected' | 'suspended';
export interface ProfileState {
  key: ProfileStateKey;
  label: string;
  tone: 'neutral' | 'warning' | 'success' | 'danger' | 'info';
  /** One sentence on what happens next; null when there is nothing to say. */
  message: string | null;
}

export const profileState = (f: Pick<MyFixer, 'status' | 'approvedItems' | 'rejectionReason'> | null | undefined): ProfileState => {
  const need = FIXER_LIMITS.minApprovedItems;
  if (!f)
    return {
      key: 'none',
      label: 'Not set up',
      tone: 'neutral',
      message: `Pick your service type, the work you do, your cities and your rates. Then add at least ${need} portfolio item with photos. Once StoneMarket approves it you are live.`,
    };
  if (isLive(f)) return { key: 'live', label: 'Live', tone: 'success', message: null };
  switch (f.status) {
    case 'active':
      return { key: 'approved', label: 'Approved', tone: 'warning', message: `Profile approved — you go live once ${need} portfolio item is approved (${f.approvedItems} so far).` };
    case 'pending_review':
      return { key: 'pending', label: FIXER_STATUS_LABELS.pending_review, tone: 'warning', message: 'StoneMarket is reviewing your profile. You can keep adding portfolio items meanwhile.' };
    case 'rejected':
      return { key: 'rejected', label: FIXER_STATUS_LABELS.rejected, tone: 'danger', message: f.rejectionReason ? `Rejected: ${f.rejectionReason}` : 'Your profile was not approved. Edit it and submit again.' };
    case 'suspended':
      return { key: 'suspended', label: FIXER_STATUS_LABELS.suspended, tone: 'danger', message: 'Your provider page is suspended. Contact StoneMarket support.' };
    default:
      return { key: 'draft', label: FIXER_STATUS_LABELS.draft, tone: 'neutral', message: 'Your profile is a draft. Submit it for review when it is ready.' };
  }
};

export interface ChecklistStep {
  key: 'profile' | 'submitted' | 'approved' | 'portfolio';
  label: string;
  done: boolean;
}

/** What stands between the provider and a live page. */
export const goLiveChecklist = (f: Pick<MyFixer, 'status' | 'approvedItems' | 'items'> | null | undefined): ChecklistStep[] => {
  const need = FIXER_LIMITS.minApprovedItems;
  const approved = f?.approvedItems ?? 0;
  const total = f?.items.length ?? 0;
  return [
    { key: 'profile', label: 'Create your provider profile', done: !!f },
    { key: 'submitted', label: 'Submit the profile for review', done: !!f && f.status !== 'draft' && f.status !== 'rejected' },
    { key: 'approved', label: 'Profile approved by StoneMarket', done: f?.status === 'active' },
    {
      key: 'portfolio',
      label:
        approved >= need
          ? `${need} approved portfolio item`
          : total
            ? `${need} approved portfolio item (${total} added, ${approved} approved)`
            : `Add a portfolio item with photos (${need} approved makes you live)`,
      done: approved >= need,
    },
  ];
};
