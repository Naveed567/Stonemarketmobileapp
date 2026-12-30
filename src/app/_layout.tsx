import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from '@expo-google-fonts/plus-jakarta-sans/useFonts';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { persistQueryCache } from '@/api/persist';
import { queryClient, setupQueryRuntime } from '@/api/query-client';
import { env } from '@/config/env';
import { useUpdateState } from '@/config/hooks';
import { AppErrorBoundary, CrashScreen } from '@/features/common/AppErrorBoundary';
import { UpdateRequiredScreen } from '@/features/common/UpdateRequiredScreen';
import { useCityStore } from '@/features/listings/city-store';
import { NotificationsRuntime } from '@/features/notifications';
import { installGlobalErrorReporting } from '@/lib/global-errors';
import { reportError } from '@/lib/logger';
import { bootstrapApp, useSessionStore } from '@/session';
import { useTheme } from '@/theme';
import { OfflineBanner, ToastHost } from '@/ui';

// The splash screen stays up until fonts and the stored session are ready.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
installGlobalErrorReporting();

/** Route-level errors (a screen that throws while rendering). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportError(error, { where: 'route' });
  }, [error]);
  return <CrashScreen onRetry={() => void retry()} detail={__DEV__ ? error.message : undefined} />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const hydrated = useSessionStore((s) => s.hydrated);

  useEffect(() => {
    const stopQueryRuntime = setupQueryRuntime();
    bootstrapApp().catch((e) => reportError(e, { where: 'bootstrap' }));
    void useCityStore.getState().hydrate();
    const stopPersist = persistQueryCache(queryClient, env.appVersion);
    return () => {
      stopPersist();
      stopQueryRuntime();
    };
  }, []);

  // A font that fails to load must not block the app — system fonts take over.
  const ready = (fontsLoaded || !!fontError) && hydrated;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <AppErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <KeyboardProvider>
            <QueryClientProvider client={queryClient}>
              <StatusBar style="dark" />
              <OfflineBanner />
              <AppGate />
              <ToastHost />
              <NotificationsRuntime />
            </QueryClientProvider>
          </KeyboardProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </AppErrorBoundary>
  );
}

/** Force-update gate: a version older than the API's minimum sees the update screen instead of the app. */
function AppGate() {
  const t = useTheme();
  const update = useUpdateState();
  if (update === 'required') return <UpdateRequiredScreen />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.page } }}>
      <Stack.Screen name="(buyer)" />
      <Stack.Screen name="(seller)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="listing/[id]" />
      <Stack.Screen name="dev/gallery" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}
