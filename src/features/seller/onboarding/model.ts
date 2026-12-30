/**
 * The onboarding wizard's rules — pure (no React, no React Native), tested in
 * model.test.ts. Mirrors the seller web app (`/onboarding`,
 * apps/seller-ui/src/utils/onboarding-form.ts): the server derives the state
 * (`@shared/seller-schema/onboarding`), this file decides which step shows,
 * checks a step before it is sent and builds the request bodies.
 */
import { normalizeIntlPhone, normalizePkPhone, type PhoneKind } from '@/lib/phone';
import { COUNTRIES, E164_RE, LINE_TERMS, SELLER_TERMS, declarableLines, toE164, type LineFlags, type TermsLine, type Vertical } from '@shared/seller-schema';
import {
  DOCUMENT_KIND_LABELS,
  DOCUMENT_LIMITS,
  EDITABLE_STEPS,
  ONBOARDING_LINES,
  answersOf,
  cleanLineAnswers,
  documentKindsFor,
  documentRulesFor,
  missingAnswers,
  type DocumentKind,
  type DocumentStatus,
  type EditableStep,
  type OnboardingAnswers,
  type OnboardingLine,
  type OnboardingState,
  type OnboardingStepState,
} from '@shared/seller-schema/onboarding';

import type { SellerLineKey } from '../lines';
import { sellerPathFor } from '../routes';
import type { BusinessPayload, LinesPayload, OnboardingData, OnboardingDoc, OnboardingProfile } from './types';

/* ───────────────────────── steps ───────────────────────── */

export const WIZARD_STEPS = ['business', 'lines', 'documents', 'terms', 'review'] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

export const isWizardStep = (v: unknown): v is WizardStep => typeof v === 'string' && (WIZARD_STEPS as readonly string[]).includes(v);

/** `?step=` of the route (a string, or an array when the link repeats it) → a wizard step, or null. */
export const stepFromParam = (param: unknown): WizardStep | null => {
  const raw = Array.isArray(param) ? param[0] : param;
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return isWizardStep(s) ? s : null;
};

export const STEP_INTRO: Record<WizardStep, string> = {
  business: 'Tell us about your business. Buyers never see your phone number — StoneMarket contacts you.',
  lines: 'Tick everything you sell. StoneMarket approves each line separately. Jo aap bechte hain sab tick karein.',
  documents: 'A few documents so we can confirm your business. Phone photos are fine.',
  terms: 'Read and accept the terms for your account and for each line you sell.',
  review: 'Check everything and send your application.',
};

export const stepIndex = (step: WizardStep): number => WIZARD_STEPS.indexOf(step);
export const nextStep = (step: WizardStep): WizardStep => WIZARD_STEPS[Math.min(stepIndex(step) + 1, WIZARD_STEPS.length - 1)]!;
export const prevStep = (step: WizardStep): WizardStep => WIZARD_STEPS[Math.max(stepIndex(step) - 1, 0)]!;

export const stepStateOf = (state: OnboardingState, key: WizardStep): OnboardingStepState | null => state.steps.find((s) => s.key === key) ?? null;
export const stepDone = (state: OnboardingState, key: WizardStep): boolean => stepStateOf(state, key)?.status === 'done';

/** Sent / decided: the fill-in steps are read-only (documents may still be added). */
export const isLocked = (state: OnboardingState): boolean => state.submitted;

/**
 * Where the seller left off: the first fill-in step that still needs something,
 * else Review. (The web reads `state.current`; that is "account" for a sign-up
 * without a phone, which is not a wizard step — so the steps are read directly.)
 */
export const resumeStep = (state: OnboardingState | null | undefined): WizardStep => {
  if (!state) return 'business';
  if (state.submitted) return 'review';
  return EDITABLE_STEPS.find((k) => !stepDone(state, k)) ?? 'review';
};

/** The step the wizard opens on: the link's `?step=`, else where the seller left off. Pinned from then on (a save must not move the screen by itself). */
export const initialStep = (param: WizardStep | null, state: OnboardingState): WizardStep => param ?? resumeStep(state);

/** Lines, documents and terms hang off the seller profile, which the first save of Business details creates. */
export const needsBusinessFirst = (step: WizardStep, data: Pick<OnboardingData, 'profile'>): boolean =>
  !data.profile && (step === 'lines' || step === 'documents' || step === 'terms');

/** A locked application shows its status instead of an editable form — except Documents. */
export const shownStep = (active: WizardStep, state: OnboardingState): WizardStep => (isLocked(state) && active !== 'documents' ? 'review' : active);

export type OnboardingView = 'verified' | 'wizard';
export const viewOf = (data: Pick<OnboardingData, 'profile'>): OnboardingView => (data.profile?.verificationStatus === 'verified' ? 'verified' : 'wizard');

/** What the Review step shows. */
export type ReviewMode = 'rejected' | 'waiting' | 'checklist';
export const reviewModeOf = (data: Pick<OnboardingData, 'profile' | 'state'>): ReviewMode =>
  data.profile?.verificationStatus === 'rejected' ? 'rejected' : data.state.submitted ? 'waiting' : 'checklist';

/** While the application waits for the team the screen re-checks now and then. */
export const isWaiting = (data: Pick<OnboardingData, 'profile' | 'state'> | null | undefined): boolean =>
  !!data?.state.submitted && data.profile?.verificationStatus === 'pending';

/** Steps an open "changes requested" still points at (each save of a step clears its item). */
export const changeSteps = (state: OnboardingState): EditableStep[] => (state.changes?.items ?? []).filter((i) => isWizardStep(i));

/** The fill-in steps as the Review checklist shows them. */
export const fillSteps = (state: OnboardingState): OnboardingStepState[] => state.steps.filter((s) => (EDITABLE_STEPS as readonly string[]).includes(s.key));

/** The line under a disabled "Submit for review", or null when it can be sent. */
export const attentionText = (state: OnboardingState): string | null => {
  if (state.canSubmit) return null;
  const todo = fillSteps(state).filter((s) => s.status !== 'done').length;
  if (!todo) return null;
  return `${todo === 1 ? 'One step still needs attention' : `${todo} steps still need attention`} — tap it above to fix.`;
};

/* ───────────────────────── business ───────────────────────── */

export const BUSINESS_FIELDS = ['businessName', 'contactName', 'country', 'city', 'marketArea', 'phone', 'description', 'website'] as const;
export type BusinessField = (typeof BUSINESS_FIELDS)[number];
export type BusinessErrors = Partial<Record<BusinessField, string>>;

export const BUSINESS_LIMITS = { businessName: 100, contactName: 80, city: 60, marketArea: 120, description: 1000, website: 200 } as const;

export interface BusinessForm {
  businessName: string;
  contactName: string;
  country: string;
  city: string;
  marketArea: string;
  /** As typed: "0300 1234567" (Pakistan) or "+971 50 123 4567". */
  phone: string;
  phoneKind: PhoneKind;
  description: string;
  website: string;
}

/** A stored phone ("+923001234567", "03001234567", "+971501234567") → what the phone field shows. */
export const phoneFieldOf = (raw: string | null | undefined): { phone: string; phoneKind: PhoneKind } => {
  const s = String(raw ?? '').replace(/[\s-]/g, '');
  if (!s) return { phone: '', phoneKind: 'pk' };
  if (s.startsWith('+92')) return { phone: `0${s.slice(3)}`, phoneKind: 'pk' };
  if (s.startsWith('+')) return { phone: s, phoneKind: 'intl' };
  if (s.startsWith('0')) return { phone: s, phoneKind: 'pk' };
  if (/^92\d{10}$/.test(s)) return { phone: `0${s.slice(2)}`, phoneKind: 'pk' };
  return /^\d{8,15}$/.test(s) ? { phone: `+${s}`, phoneKind: 'intl' } : { phone: s, phoneKind: 'pk' };
};

/** What the phone field holds → E.164 for `phoneE164`, or null. Pakistan accepts mobiles and landlines typed the local way. */
export const e164Of = (phone: string, kind: PhoneKind): string | null => {
  if (kind === 'intl') {
    const intl = normalizeIntlPhone(phone);
    return intl && E164_RE.test(intl) ? intl : null;
  }
  const mobile = normalizePkPhone(phone);
  if (mobile) return `+92${mobile.slice(1)}`;
  return phone.replace(/\D/g, '').startsWith('0') ? toE164('92', phone) : null;
};

/** The country an international number belongs to (longest dial code wins), or null. */
export const countryForE164 = (e164: string | null | undefined): string | null => {
  const digits = String(e164 ?? '').replace(/^\+/, '');
  if (!/^\d+$/.test(digits)) return null;
  const match = COUNTRIES.filter((c) => digits.startsWith(c.dial)).sort((a, b) => b.dial.length - a.dial.length)[0];
  return match?.code ?? null;
};

/** The form as the API has it; a first visit starts from the account (name, city, phone → country). */
export const businessFormOf = (data: Pick<OnboardingData, 'profile' | 'user'>): BusinessForm => {
  const p = data.profile;
  const phone = phoneFieldOf(p?.phoneE164 ?? data.user.phone);
  const guessed = !p && phone.phoneKind === 'intl' ? countryForE164(e164Of(phone.phone, 'intl')) : null;
  return {
    businessName: p?.businessName ?? '',
    contactName: p?.contactName ?? data.user.name ?? '',
    country: p?.country ?? guessed ?? 'PK',
    city: p?.city ?? data.user.city ?? '',
    marketArea: p?.marketArea ?? '',
    ...phone,
    description: p?.description ?? '',
    website: p?.website ?? '',
  };
};

const WEBSITE_RE = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/\S*)?$/i;

/** Problems of the business step in on-screen order (the first key is the first invalid field). */
export const validateBusiness = (f: BusinessForm): BusinessErrors => {
  const found: BusinessErrors = {};
  if (f.businessName.trim().length < 2) found.businessName = 'Enter your business name';
  if (f.contactName.trim().length < 2) found.contactName = 'Who should StoneMarket call?';
  if (!f.country) found.country = 'Select your country';
  if (!f.city.trim()) found.city = 'Enter your city';
  if (f.country === 'PK' && !f.marketArea.trim()) found.marketArea = 'Enter your market or area';
  if (!e164Of(f.phone, f.phoneKind)) {
    found.phone = !f.phone.trim()
      ? 'Enter your phone / WhatsApp number'
      : f.phoneKind === 'pk'
        ? 'Enter a number like 0300 1234567'
        : 'Enter the number with its country code, like +971 50 123 4567';
  }
  const w = f.website.trim();
  if (w && (!WEBSITE_RE.test(w) || w.length > BUSINESS_LIMITS.website)) found.website = 'Enter a website like example.com';
  const ordered: BusinessErrors = {};
  for (const k of BUSINESS_FIELDS) if (found[k]) ordered[k] = found[k];
  return ordered;
};

export const firstProblem = <K extends string>(problems: Partial<Record<K, string>>): K | null => (Object.keys(problems)[0] as K | undefined) ?? null;

/** `PUT /api/onboarding/business` body. Call after `validateBusiness` found nothing. */
export const businessPayload = (f: BusinessForm): BusinessPayload => ({
  businessName: f.businessName.trim(),
  contactName: f.contactName.trim(),
  country: f.country,
  city: f.city.trim(),
  marketArea: f.marketArea.trim(),
  phoneE164: e164Of(f.phone, f.phoneKind) ?? '',
  description: f.description.trim(),
  website: f.website.trim(),
});

export const sameBusiness = (a: BusinessForm, b: BusinessForm): boolean =>
  (Object.keys(a) as (keyof BusinessForm)[]).every((k) => a[k].trim() === b[k].trim());

/** The business field a server validation message is about (API messages name the field or its label). */
export const fieldForServerError = (message: string): BusinessField | null => {
  const m = message.toLowerCase();
  if (/businessname|business name/.test(m)) return 'businessName';
  if (/contactname|contact person/.test(m)) return 'contactName';
  if (/market|area/.test(m)) return 'marketArea';
  if (/website/.test(m)) return 'website';
  if (/phone|whatsapp/.test(m)) return 'phone';
  if (/country/.test(m)) return 'country';
  if (/\bcity\b/.test(m)) return 'city';
  if (/description|about/.test(m)) return 'description';
  return null;
};

/* ───────────────────────── lines ───────────────────────── */

/** The app's own flags (`/api/mobile/config`) for the lines that have one. Stone has none. */
export interface AppLineFlags {
  machinery: boolean;
  blocks: boolean;
  services: boolean;
  supplies: boolean;
}

const APP_FLAG: Record<Vertical, keyof AppLineFlags | null> = { STONE: null, MACHINERY: 'machinery', BLOCKS: 'blocks', SERVICES: 'services', SUPPLIES: 'supplies' };

export const LINE_KEY: Record<Vertical, SellerLineKey> = { STONE: 'stone', MACHINERY: 'machinery', BLOCKS: 'blocks', SERVICES: 'services', SUPPLIES: 'supplies' };

/**
 * The rows of "What you sell": what the API lets this country declare
 * (`declarableLines` with the API's flags) AND whose flag is on in the app.
 * A line the seller already declared stays, so saving never drops it silently.
 */
export const offeredLines = (
  country: string | null | undefined,
  apiFlags: LineFlags,
  appFlags: AppLineFlags,
  saved: readonly Vertical[] = [],
): OnboardingLine[] =>
  declarableLines(country, apiFlags)
    .filter((l) => {
      const flag = APP_FLAG[l];
      return !flag || appFlags[flag] || saved.includes(l);
    })
    .map((l) => ONBOARDING_LINES[l]);

export interface LinesForm {
  selected: Vertical[];
  /** As typed — cleaned by `linesPayload`. */
  answers: OnboardingAnswers;
}

/** The form as the API has it (lines that no longer apply to the country are left out). */
export const linesFormOf = (data: Pick<OnboardingData, 'profile' | 'answers' | 'flags'>): LinesForm => {
  const allowed = declarableLines(data.profile?.country ?? 'PK', data.flags);
  return {
    selected: (data.profile?.requestedVerticals ?? []).filter((l) => allowed.includes(l)),
    answers: answersOf(data.answers),
  };
};

export const toggleLine = (form: LinesForm, line: Vertical): LinesForm => ({
  ...form,
  selected: form.selected.includes(line) ? form.selected.filter((l) => l !== line) : [...form.selected, line],
});

/** Sets one answer; an empty value removes it. */
export const setAnswer = (form: LinesForm, line: Vertical, key: string, value: string | string[] | undefined): LinesForm => {
  const next = { ...(form.answers[line] ?? {}) };
  if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) delete next[key];
  else next[key] = value;
  return { ...form, answers: { ...form.answers, [line]: next } };
};

const orderedSelection = (form: LinesForm): Vertical[] => (Object.keys(ONBOARDING_LINES) as Vertical[]).filter((l) => form.selected.includes(l));

/** The first problem of the lines step (the API's own wording), or null. */
export const validateLines = (form: LinesForm): string | null => {
  const lines = orderedSelection(form);
  if (!lines.length) return 'Choose at least one thing you sell.';
  for (const l of lines) {
    const miss = missingAnswers(l, cleanLineAnswers(l, form.answers[l]));
    if (miss.length) return `${ONBOARDING_LINES[l].title.split(' — ')[0]}: ${miss[0]}`;
  }
  return null;
};

/** `PUT /api/onboarding/lines` body: the ticked lines with their cleaned answers (answers of unticked lines are dropped). */
export const linesPayload = (form: LinesForm): LinesPayload => {
  const lines = orderedSelection(form);
  const answers: OnboardingAnswers = {};
  for (const l of lines) answers[l] = cleanLineAnswers(l, form.answers[l]);
  return { lines, answers };
};

export const sameLines = (a: LinesForm, b: LinesForm): boolean => JSON.stringify(linesPayload(a)) === JSON.stringify(linesPayload(b));

/* ───────────────────────── documents ───────────────────────── */

export const DOC_STATUS_META: Record<DocumentStatus, { label: string; tone: 'warning' | 'success' | 'danger' }> = {
  pending: { label: 'Waiting for review', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'success' },
  rejected: { label: 'Not accepted', tone: 'danger' },
};

export interface DocumentRow {
  kind: DocumentKind;
  label: string;
  /** "Required", "Option 1" / "Option 2" (one option is enough) or "Optional". */
  tag: string;
  docs: OnboardingDoc[];
  /** `DOCUMENT_LIMITS.perKind` files that are not rejected — remove one before adding. */
  full: boolean;
}

export const docTag = (country: string | null | undefined, kind: DocumentKind): string => {
  const groups = documentRulesFor(country).anyOf;
  const gi = groups.findIndex((g) => g.includes(kind));
  if (gi < 0) return 'Optional';
  return groups.length > 1 ? `Option ${gi + 1}` : 'Required';
};

/** One row per document kind this country is asked for, with its uploaded files. */
export const documentRows = (country: string | null | undefined, docs: readonly OnboardingDoc[]): DocumentRow[] =>
  documentKindsFor(country).map((kind) => {
    const mine = docs.filter((d) => d.kind === kind);
    return {
      kind,
      label: DOCUMENT_KIND_LABELS[kind],
      tag: docTag(country, kind),
      docs: mine,
      full: mine.filter((d) => d.status !== 'rejected').length >= DOCUMENT_LIMITS.perKind,
    };
  });

/** Why a picked file cannot be sent (the API's own messages), or null. */
export const fileProblem = (file: { mimeType?: string | null; bytes?: number | null }): string | null => {
  if (typeof file.bytes === 'number' && file.bytes > DOCUMENT_LIMITS.maxBytes) return 'File is larger than 10 MB';
  if (file.mimeType && !DOCUMENT_LIMITS.mimes.includes(file.mimeType.toLowerCase())) return 'Upload a photo (JPG, PNG) or a PDF';
  return null;
};

/** The API takes uploads while the application is pending — before and after it is sent. */
export const canUploadDocs = (profile: Pick<OnboardingProfile, 'verificationStatus'> | null | undefined): boolean => profile?.verificationStatus === 'pending';

/** Removing is allowed only before the application is sent, and only for a file nobody reviewed yet. */
export const canRemoveDoc = (doc: Pick<OnboardingDoc, 'status'>, locked: boolean): boolean => !locked && doc.status === 'pending';

export const isPdf = (doc: Pick<OnboardingDoc, 'mime'>): boolean => doc.mime === 'application/pdf';

/** Name of the temporary copy a private document is downloaded to. */
export const tempFileName = (doc: Pick<OnboardingDoc, 'id' | 'mime'>): string => `sm-doc-${doc.id.replace(/[^A-Za-z0-9_-]/g, '')}.${isPdf(doc) ? 'pdf' : 'jpg'}`;

export const formatBytes = (bytes: number | null | undefined): string => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/* ───────────────────────── terms ───────────────────────── */

export interface TermsBlockText {
  key: string;
  title: string;
  version: string;
  points: readonly string[];
}

/** The Seller Terms plus the terms of each declared line — everything `POST /api/onboarding/terms` accepts in one call. */
export const termsBlocks = (termsLines: readonly TermsLine[]): TermsBlockText[] => [
  { key: 'seller', title: SELLER_TERMS.title, version: SELLER_TERMS.version, points: SELLER_TERMS.points },
  ...termsLines.map((l) => ({ key: l, title: LINE_TERMS[l].title, version: LINE_TERMS[l].version, points: LINE_TERMS[l].points })),
];

export const termsAcceptLabel = (termsLines: readonly TermsLine[]): string =>
  `I have read and accept the ${SELLER_TERMS.title}${termsLines.length ? ` and the ${termsLines.map((l) => LINE_TERMS[l].title).join(', ')}` : ''}.`;

/* ───────────────────────── after verification ───────────────────────── */

/** A first-listing card's web href ("/dashboard/machinery/new") → the app path, or null when the app has no screen for it. */
export const firstListingPath = (webHref: string): string | null => {
  const at = webHref.indexOf('?');
  return at < 0 ? sellerPathFor(webHref) : sellerPathFor(webHref.slice(0, at), webHref.slice(at));
};
