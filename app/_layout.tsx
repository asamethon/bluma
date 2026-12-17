import '@/i18n';
import 'react-native-reanimated';
import '@/features/notifications/services/foregroundNotifications';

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
import { useScreenTracking } from '@/features/bootstrap/hooks/useScreenTracking';
import { OtaSplashCover } from '@/features/updates/components/OtaSplashCover';
import { useOtaGate } from '@/features/updates/hooks/useOtaGate';
import { useOtaRouteMemory } from '@/features/updates/hooks/useOtaRouteMemory';
import { useOtaUpdates } from '@/features/updates/hooks/useOtaUpdates';
import { startOtaLaunch } from '@/features/updates/services/otaRuntime';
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
// Native splash açıkken OTA kontrolü (≤3 sn) ve varsa indirme (≤15 sn) → reloadAsync.
startOtaLaunch();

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
  useNotificationRouting(appReady);
  useOtaUpdates(appReady);
  useOtaRouteMemory(appReady);
  const otaSettled = useOtaGate(state => state.coldSettled);
  useRemoteFlags(appReady);
  useMilestoneGate(appReady);
  useCelebrationGate(appReady);

  const onLayoutRootView = useCallback(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  // OTA kararı verilene kadar native splash'in birebir kopyası (native splash'in
  // altında); indirme uzarsa native splash kalkar, kopyada yazı belirir.
  if (!fontsLoaded || !otaSettled) return <OtaSplashCover always />;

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
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen name="+not-found" />
                  <Stack.Screen name="milestone" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="celebration" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="loyal/celebrate" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="post/compose" options={{ presentation: 'fullScreenModal' }} />
                  <Stack.Screen name="questions/[id]/answer" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
                  {/* Okuyucuda ve üstünde açılan yorum listesinde iOS kenardan kaydırarak geri
                      kapalı: metin seçerken ve tutamaç sürüklerken yanlışlıkla geri gidiliyordu.
                      Geri düğmesi çalışır; Android'in sistem geri hareketi etkilenmez
                      (gestureEnabled yalnız iOS). Paragraf yorumları okuyucunun içindeki sayfadır. */}
                  <Stack.Screen name="story/[id]" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="story/[id]/comments" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="wrapped" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
                </Stack>
                <StatusBar style="auto" />
                <AuthGateSheet />
                <PushPromptSheet />
                <SafetySheets />
                <UndoToast />
              </GuestProvider>
              <BootSplash visible={!appReady} onIntroFinished={onIntroFinished} />
              <OtaSplashCover />
            </ErrorBoundary>
          </BottomSheetModalProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
