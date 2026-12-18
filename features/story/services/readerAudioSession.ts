import { setAppAudioMode } from '@/services/audio/session';

/**
 * Okuyucunun ses oturumu. Bölüm şarkısı (Apple Music / YouTube) ve ambiyans
 * BİRLİKTE çalar: oturum her zaman `mixWithOthers`. Kilit ekranı oynatıcısı
 * (Now Playing / `setActiveForLockScreen`) hiç kullanılmaz: expo-audio onu
 * yalnız `doNotMix` ile açabiliyor ve iPhone 11 denemesinde Apple Music'i
 * ambiyansla birlikte çaldırmıyordu (docs/V4-FAZ3-PLANI.md §0-1).
 * Android 4.0.0 (28)'den beri expo-audio'nun ön plan hizmeti binary'de YOK
 * (app.config.js): `setActiveForLockScreen` Android'de çağrılmamalı.
 * Oturum `setAppAudioMode` ile kurulur: Wrapped müziği kapanınca bu kipi geri yükler.
 */
export function enterReaderAudioSession(): Promise<void> {
  return setAppAudioMode({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'mixWithOthers',
  }).catch(() => {});
}

/** Okuyucudan çıkınca arka plan çalma kapanır; karıştırma kipi korunur. */
export function leaveReaderAudioSession(): Promise<void> {
  return setAppAudioMode({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: 'mixWithOthers',
  }).catch(() => {});
}
