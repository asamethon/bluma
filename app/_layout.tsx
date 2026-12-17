import '@/i18n';
import 'react-native-reanimated';
import '@/features/notifications/services/foregroundNotifications';

import { SeasonEndNotice } from '@/features/appIcon/components/SeasonEndNotice';
import { useAppIconGate } from '@/features/appIcon/hooks/useAppIconGate';
import { AuthGateSheet } from '@/features/auth/components/AuthGateSheet';
import { PushPromptSheet } from '@/features/notifications/components/PushPromptSheet';
import { SafetySheets } from '@/features/safety/components/SafetySheets';
import { UndoToast } from '@/features/safety/components/UndoToast';
import ErrorBoundary from '@/components/ErrorBoundary';
import { BootSplash } from '@/features/bootstrap/components/BootSplash';
import { configureGoogleSignIn } from '@/config/googleSignIn';
import { initSentry } from '@/config/sentry';
import { GuestProvider } from '@/contexts/GuestContext';
import { useEmailVerificationAlert } from '@/features/auth/hooks/useEmailVerificationAlert';
import { useAppFonts } from '@/features/bootstrap/hooks/useAppFonts';
import { useBootSequence } from '@/features/bootstrap/hooks/useBootSequence';
import { useNavigationTheme } from '@/features/bootstrap/hooks/useNavigationTheme';
import { useNotificationRouting } from '@/features/bootstrap/hooks/useNotificationRouting';
import { useNavigationGuard } from '@/features/navigation/hooks/useNavigationGuard';
import { STACK_SCREEN_OPTIONS } from '@/features/navigation/stackOptions';
import { useScreenTracking } from '@/features/bootstrap/hooks/useScreenTracking';
import { useOtaUpdates } from '@/features/updates/hooks/useOtaUpdates';
import { recordOtaLaunch } from '@/features/updates/services/otaLaunch';
import { useRemoteFlags } from '@/features/flags/hooks/useRemoteFlags';
import { useCelebrationGate } from '@/features/celebration/hooks/useCelebrationGate';
import { useMilestoneGate } from '@/features/milestone/hooks/useMilestoneGate';
import { DeviceBannedScreen } from '@/features/moderation/components/DeviceBannedScreen';
import { useDeviceBan } from '@/features/moderation/hooks/useDeviceBan';
import { store } from '@/store';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import * as Sentry from '@sentry/react-native';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

SplashScreen.preventAutoHideAsync();
configureGoogleSignIn();
initSentry();
// OTA'yı soğuk açılışta native taraf yükler (app.json → fallbackToCacheTimeout);
// JS reloadAsync yok. Burada yalnız yeni paketin çalıştığı ölçülür.
recordOtaLaunch();

/** Açılış ekranının arkasındaki koyu mor zemin (tema yüklenmeden önce görünür). */
const BOOT_BACKGROUND = '#2A1B52';

function RootLayout() {
  return (
    <Provider store={store}>
      <RootLayoutInner />
    </Provider>
  );
}

export default Sentry.wrap(RootLayout);

function RootLayoutInner() {
  const navigationTheme = useNavigationTheme();
  const fontsLoaded = useAppFonts();
  const deviceBan = useDeviceBan();
  const { appReady, onIntroFinished } = useBootSequence(fontsLoaded, !deviceBan.checking);
  useEmailVerificationAlert();
  useScreenTracking();
  useNavigationGuard();
  useNotificationRouting(appReady);
  useOtaUpdates(appReady);
  useRemoteFlags(appReady);
  useMilestoneGate(appReady);
  useCelebrationGate(appReady);
  useAppIconGate(appReady);

  const onLayoutRootView = useCallback(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  // Banlı cihazda uygulama hiç açılmaz; kurallar yazmayı zaten reddediyor,
  // buradaki ekran kullanıcıya sebebini söyler. Karar perdenin arkasında
  // verilir (useBootSequence ban cevabını bekler), bu yüzden kullanıcı
  // uygulamayı bir an görüp sonra bu ekrana düşmez.
  if (deviceBan.ban) return <DeviceBannedScreen reason={deviceBan.ban.reason} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: BOOT_BACKGROUND }} onLayout={onLayoutRootView}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <BottomSheetModalProvider>
            <ErrorBoundary>
              {/* Ağaç açılış perdesinin ARKASINDA kurulur: perde kalktığında
                  ana ekran çizilmiş olur, arada boş bir kare kalmaz. */}
              <GuestProvider>
                {/* Kaydırarak geri her yerde kapalı: tek kaynak STACK_SCREEN_OPTIONS. */}
                <Stack screenOptions={STACK_SCREEN_OPTIONS}>
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen name="+not-found" />
                  <Stack.Screen name="milestone" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="celebration" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="loyal/celebrate" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="post/compose" options={{ presentation: 'fullScreenModal' }} />
                  <Stack.Screen name="questions/[id]/answer" options={{ animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="wrapped" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="app-icon" options={{ presentation: 'modal' }} />
                </Stack>
                <StatusBar style="auto" />
                <AuthGateSheet />
                <PushPromptSheet />
                <SafetySheets />
                <UndoToast />
                <SeasonEndNotice />
              </GuestProvider>
              <BootSplash visible={!appReady} onIntroFinished={onIntroFinished} />
            </ErrorBoundary>
          </BottomSheetModalProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
