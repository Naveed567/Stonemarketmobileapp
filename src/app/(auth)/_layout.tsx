import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

/** Welcome, sign-in, sign-up, forgot password. No guard: every screen here is public. */
export default function AuthLayout() {
  const t = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.page } }} />;
}
