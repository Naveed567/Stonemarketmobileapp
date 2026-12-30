/**
 * Shapes of `/api/onboarding/*` (the API's `profileView` / `docView` in
 * apps/api/src/modules/onboarding/onboarding.controller.ts). The state itself
 * is derived on the server by the shared model.
 */
import type { LineFlags, Vertical } from '@shared/seller-schema';
import type { DocumentStatus, OnboardingAnswers, OnboardingState } from '@shared/seller-schema/onboarding';

/** One private verification document — never a URL or a storage key. */
export interface OnboardingDoc {
  id: string;
  kind: string;
  kindLabel: string;
  fileName: string | null;
  mime: string;
  size: number;
  status: DocumentStatus;
  rejectReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface OnboardingProfile {
  id: string;
  businessName: string;
  contactName: string | null;
  city: string;
  marketArea: string;
  country: string;
  currency: 'PKR' | 'USD';
  description: string | null;
  website: string | null;
  whatsappNumber: string;
  phoneE164: string | null;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  rejectionReason: string | null;
  verticals: Vertical[];
  requestedVerticals: Vertical[];
  termsAcceptedAt: string | null;
  termsVersion: string | null;
  lineTerms: { line: string; version: string; acceptedAt: string }[];
  onboardingStep: string | null;
  onboardingSubmittedAt: string | null;
  createdAt: string;
}

/** `GET /api/onboarding`. */
export interface OnboardingData {
  state: OnboardingState;
  profile: OnboardingProfile | null;
  answers: OnboardingAnswers;
  documents: OnboardingDoc[];
  /** The API's own line flags (blocks, services, supplies). */
  flags: LineFlags;
  declarable: Vertical[];
  user: { name: string; phone: string | null; city: string | null };
}

/** What every write answers with — merged into the cached `OnboardingData`. */
export type OnboardingPatch = Partial<Pick<OnboardingData, 'state' | 'profile' | 'answers' | 'documents'>>;

/** `PUT /api/onboarding/business`. */
export interface BusinessPayload {
  businessName: string;
  contactName: string;
  country: string;
  city: string;
  marketArea: string;
  phoneE164: string;
  description: string;
  website: string;
}

/** `PUT /api/onboarding/lines`. */
export interface LinesPayload {
  lines: Vertical[];
  answers: OnboardingAnswers;
}
