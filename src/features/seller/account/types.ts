/** `GET /api/onboarding` and `PUT /api/onboarding/lines` as the Product lines screen reads them (web repo: modules/onboarding, `profileView`). */
import type { Vertical } from '@shared/seller-schema';
import type { OnboardingAnswers, OnboardingState } from '@shared/seller-schema/onboarding';

/** The seller profile with its lines — `verticals` = approved, `requestedVerticals` = everything asked for. */
export interface LinesProfile {
  id: string;
  businessName: string;
  country: string;
  currency: string;
  verificationStatus: string;
  verticals: Vertical[];
  requestedVerticals: Vertical[];
  lineTerms: { line: string; version: string | number; acceptedAt: string }[];
}

/** `GET /api/onboarding` — only the parts this screen uses. */
export interface LinesState {
  state: OnboardingState;
  profile: LinesProfile | null;
  answers: OnboardingAnswers;
  /** The API's own flags (blocks / services / supplies) — what a seller may DECLARE. */
  flags: { blocks: boolean; services: boolean; supplies?: boolean };
  /** Lines this seller's country may declare. */
  declarable: Vertical[];
}

/** `PUT /api/onboarding/lines` → the profile and answers after the request. */
export interface LinesSaved {
  state: OnboardingState;
  profile: LinesProfile;
  answers: OnboardingAnswers;
}

/** The body of `PUT /api/onboarding/lines`. */
export interface LinesRequestBody {
  lines: Vertical[];
  answers: OnboardingAnswers;
}

/** `POST /api/auth/line-terms` → the stored list. */
export interface LineTermsSaved {
  lineTerms: { line: string; version: string | number; acceptedAt: string; acceptedBy?: string | null }[];
}
