import { Redirect, Stack } from 'expo-router';

import { useSeller } from '@/features/seller/hooks';
import { sellerRoutes } from '@/features/seller/routes';
import { href } from '@/navigation/links';
import { useTheme } from '@/theme';

/**
 * Everything under /dashboard: the five tabs plus the screens pushed on top of
 * them (forms, threads, other product lines). Like the seller web app, a
 * seller who is not verified yet is held on the onboarding wizard.
 */
export default function SellerDashboardLayout() {
  const t = useTheme();
  const { verified } = useSeller();
  if (!verified) return <Redirect href={href(sellerRoutes.onboarding())} />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.page } }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
