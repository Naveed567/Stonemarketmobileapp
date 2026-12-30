/**
 * Seller account — pure rules (tested).
 *
 * Product lines: a verified seller sees the lines that are APPROVED, the ones
 * WAITING for approval and the ones the country may still ask for. Asking is
 * `PUT /api/onboarding/lines` with every known line plus the new ones and the
 * new lines' answers (the web's `RequestLinesCard`); it never grants a line.
 * A line with its own terms needs the CURRENT version accepted
 * (`POST /api/auth/line-terms`) before its first listing.
 */
import { LINE_TERMS, VERTICALS, isTermsLine, lineTermsCurrent, normalizeVerticals, type LineTermsRecord, type TermsLine, type Vertical } from '@shared/seller-schema';
import { ONBOARDING_LINES, cleanLineAnswers, missingAnswers, type LineAnswers, type LineQuestion, type OnboardingAnswers } from '@shared/seller-schema/onboarding';

import type { SellerLineKey } from '../lines';
import { sellerRoutes } from '../routes';
import type { LinesRequestBody } from './types';

export type LineStatus = 'approved' | 'pending' | 'available';

export interface LineRow {
  line: Vertical;
  /** "Machinery — new / used" */
  title: string;
  /** "Machinery" */
  short: string;
  description: string;
  categories: readonly string[];
  questions: readonly LineQuestion[];
  status: LineStatus;
  /** The line has its own terms (Machinery, Blocks, Services, Supplies). */
  termsLine: TermsLine | null;
  /** Approved, but the current version of its terms is not accepted yet. */
  termsDue: boolean;
}

export interface LinesProfileLike {
  verticals?: readonly string[] | null;
  requestedVerticals?: readonly string[] | null;
  lineTerms?: readonly { line: string; version: string | number; acceptedAt?: string }[] | null;
}

export const shortTitle = (line: Vertical): string => ONBOARDING_LINES[line].title.split(' — ')[0]!;

export const approvedOf = (profile: LinesProfileLike | null | undefined): Vertical[] => (profile ? normalizeVerticals(profile.verticals ?? [], true) : []);

export const pendingOf = (profile: LinesProfileLike | null | undefined): Vertical[] => {
  if (!profile) return [];
  const approved = approvedOf(profile);
  return normalizeVerticals(profile.requestedVerticals ?? [], false).filter((v) => !approved.includes(v));
};

const termsRecords = (profile: LinesProfileLike | null | undefined): LineTermsRecord[] =>
  (profile?.lineTerms ?? []).map((r) => ({ line: r.line, version: String(r.version), acceptedAt: r.acceptedAt ?? '' }));

/** Every line worth showing, in the catalogue's order: approved, waiting, then what the country may still ask for. */
export const lineRows = (profile: LinesProfileLike | null | undefined, declarable: readonly Vertical[]): LineRow[] => {
  const approved = approvedOf(profile);
  const pending = pendingOf(profile);
  const records = termsRecords(profile);
  return VERTICALS.filter((line) => approved.includes(line) || pending.includes(line) || declarable.includes(line)).map((line) => {
    const meta = ONBOARDING_LINES[line];
    const status: LineStatus = approved.includes(line) ? 'approved' : pending.includes(line) ? 'pending' : 'available';
    const termsLine = isTermsLine(line) ? line : null;
    return {
      line,
      title: meta.title,
      short: shortTitle(line),
      description: meta.description,
      categories: meta.categories,
      questions: meta.questions,
      status,
      termsLine,
      termsDue: status === 'approved' && termsLine !== null && !lineTermsCurrent(records, termsLine),
    };
  });
};

export const rowsWith = (rows: readonly LineRow[], status: LineStatus): LineRow[] => rows.filter((r) => r.status === status);

/** The terms a row asks the seller to accept. */
export const termsOf = (line: TermsLine) => LINE_TERMS[line];

/** Tick / untick a line to ask for. */
export const togglePicked = (picked: readonly Vertical[], line: Vertical): Vertical[] => (picked.includes(line) ? picked.filter((l) => l !== line) : [...picked, line]);

/** One answer changed; an empty value removes the key (the web's `onAnswer`). */
export const withAnswer = (answers: OnboardingAnswers, line: Vertical, key: string, value: string | string[] | null | undefined): OnboardingAnswers => {
  const next: LineAnswers = { ...(answers[line] ?? {}) };
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) delete next[key];
  else next[key] = value;
  return { ...answers, [line]: next };
};

/** Required questions still open, per ticked line → question key → message. */
export const requestProblems = (picked: readonly Vertical[], answers: OnboardingAnswers): Partial<Record<Vertical, Record<string, string>>> => {
  const out: Partial<Record<Vertical, Record<string, string>>> = {};
  for (const line of picked) {
    const clean = cleanLineAnswers(line, answers[line]);
    const missing = missingAnswers(line, clean);
    if (!missing.length) continue;
    const byKey: Record<string, string> = {};
    for (const q of ONBOARDING_LINES[line].questions) if (missing.includes(q.label)) byKey[q.key] = q.kind === 'multi' ? 'Choose at least one' : 'Choose one';
    out[line] = byKey;
  }
  return out;
};

/** The first open question as the API would word it: "Machinery: New or used machines?" */
export const firstRequestProblem = (picked: readonly Vertical[], answers: OnboardingAnswers): string | null => {
  for (const line of picked) {
    const missing = missingAnswers(line, cleanLineAnswers(line, answers[line]));
    if (missing.length) return `${shortTitle(line)}: ${missing[0]}`;
  }
  return null;
};

/**
 * Body of the request: every line the profile already has (approved or waiting)
 * plus the ticked ones — the API ADDS the new ones to the request list — and
 * the answers of the ticked lines only (stored answers of the others stay).
 */
export const requestBody = (profile: LinesProfileLike | null | undefined, picked: readonly Vertical[], answers: OnboardingAnswers): LinesRequestBody => {
  const fresh = picked.filter((l) => !approvedOf(profile).includes(l) && !pendingOf(profile).includes(l));
  const lines = [...new Set([...approvedOf(profile), ...pendingOf(profile), ...fresh])];
  const out: OnboardingAnswers = {};
  for (const line of fresh) out[line] = cleanLineAnswers(line, answers[line]);
  return { lines, answers: out };
};

export const requestLabel = (count: number): string => (count === 1 ? 'Request this line' : `Request these ${count} lines`);

/** The app's key for a line (the dashboard sections). */
export const lineKeyOf = (line: Vertical): SellerLineKey => line.toLowerCase() as SellerLineKey;

/** Where a line's listings live in the app. */
export const lineHome = (key: SellerLineKey): string => (key === 'stone' ? sellerRoutes.listings : key === 'services' ? sellerRoutes.services : sellerRoutes.section(key));

/* ---------------- security hub ---------------- */

export interface SecurityFacts {
  hasPassword: boolean;
  phone: string | null;
  email: string | null;
}

export const passwordRow = (hasPassword: boolean): { title: string; subtitle: string } =>
  hasPassword ? { title: 'Change password', subtitle: 'You will need your current password.' } : { title: 'Set a password', subtitle: 'Your account has no password yet — a code to your phone confirms it is you.' };

export const emailRow = (email: string | null | undefined): { title: string; value: string } => (email ? { title: 'Change email', value: email } : { title: 'Add an email', value: 'Not added' });
