import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';

import { startUploadRuntime } from '@/features/media';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useMode, useSession, useSessionStore } from '@/session';
import { useTheme } from '@/theme';

/**
 * Seller side — needs a seller session. Without one (signed out, session
 * ended, a deep link) the seller sign-in opens instead. Opening any seller
 * screen puts the app in Seller mode. Video uploads that were interrupted
 * (app closed, no network) are picked up again here.
 */
export default function SellerLayout() {
  const t = useTheme();
  const session = useSession('seller');
  const mode = useMode();
  const setMode = useSessionStore((s) => s.setMode);

  useEffect(() => {
    if (session && mode !== 'seller') setMode('seller');
  }, [session, mode, setMode]);

  useEffect(() => {
    if (session) startUploadRuntime();
  }, [session]);

  if (!session) return <Redirect href={href(appRoutes.signIn('seller'))} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.page } }} />;
}
