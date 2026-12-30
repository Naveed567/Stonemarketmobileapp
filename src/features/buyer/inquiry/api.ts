import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey, useIsSignedIn } from '@/session';

import type { GuestContact } from '../kit/guest';
import { buildInquiryBody, type InquiryResponse } from './model';

/**
 * `POST /api/inquiries` (optionalAuth): a signed-in buyer opens a thread on
 * their account; a guest sends name + phone and the API reuses the buyer
 * account with that number or creates a password-less one (`guest`, `account`
 * in the answer). 5 guest inquiries per connection per hour.
 */
export const useSendInquiry = () => {
  const signedIn = useIsSignedIn('buyer');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: { listingId: string; message: string; guest: GuestContact }) =>
      api.post<InquiryResponse>('/api/inquiries', { auth: signedIn ? 'buyer' : 'none', body: buildInquiryBody({ ...draft, signedIn }) }),
    onSuccess: () => {
      // Every buyer inquiry list lives under the buyer's private keys.
      if (signedIn) void queryClient.invalidateQueries({ queryKey: privateKey('buyer', 'inquiries') });
    },
  });
};
