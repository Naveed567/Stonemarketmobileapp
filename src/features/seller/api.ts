import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey, useIsSignedIn } from '@/session';
import type { OnboardingState } from '@shared/seller-schema/onboarding';

export const sellerKeys = {
  onboarding: privateKey('seller', 'onboarding'),
};

/**
 * The seller's onboarding state, computed by the API with the shared model
 * (`GET /api/onboarding`): steps with done / current / todo, percent,
 * submitted, an open change request. M3's wizard writes through the same
 * module (`PUT /business`, `PUT /lines`, `POST /documents`, `POST /terms`, `POST /submit`).
 */
export const useOnboardingState = () => {
  const signedIn = useIsSignedIn('seller');
  return useQuery({
    queryKey: sellerKeys.onboarding,
    enabled: signedIn,
    staleTime: 60_000,
    queryFn: async () => (await api.get<{ state: OnboardingState }>('/api/onboarding', { auth: 'seller' })).state,
  });
};
