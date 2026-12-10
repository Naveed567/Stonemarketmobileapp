import { useLocalSearchParams } from 'expo-router';

import type { Role } from '@/session';

/** `?role=buyer|seller` on the auth screens (default buyer) and an optional `?phone=` prefill. */
export const useAuthParams = (): { role: Role; phone: string } => {
  const params = useLocalSearchParams<{ role?: string; phone?: string }>();
  return {
    role: params.role === 'seller' ? 'seller' : 'buyer',
    phone: typeof params.phone === 'string' ? params.phone : '',
  };
};

export const ROLE_COPY: Record<Role, { eyebrow: string; other: Role; otherLabel: string }> = {
  buyer: { eyebrow: 'Buyer account', other: 'seller', otherLabel: 'I sell stone — seller sign in' },
  seller: { eyebrow: 'Seller account', other: 'buyer', otherLabel: 'I am buying — buyer sign in' },
};
