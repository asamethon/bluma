import { setAudioModeAsync } from 'expo-audio';
import { useEffect } from 'react';

/**
 * Test ekranı açıkken ses oturumu "playback" kategorisinde: sessiz modda ve
 * arka planda çalar. mixWithOthers ile Apple Music ve ambiyans birlikte
 * çalabilir. Ekrandan çıkınca arka plan çalma kapatılır.
 */
export function useTestAudioSession(lockScreen: boolean) {
  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      // Kilit ekranı kontrolleri expo-audio'da yalnız doNotMix ile çalışır.
      interruptionMode: lockScreen ? 'doNotMix' : 'mixWithOthers',
    }).catch(() => {});
  }, [lockScreen]);

  useEffect(() => () => {
    void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' })
      .catch(() => {});
  }, []);
}
