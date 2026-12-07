import { useEffect } from 'react';
import { AppState } from 'react-native';
import { pauseYouTubeForBackground } from '../services/song/youtubePlayback';

/**
 * Dış sistem: uygulama arka plana geçince YouTube durur (YouTube kuralı; iOS'ta
 * arka plan ses kipi açık olduğundan WebView kendiliğinden durmaz). Apple Music
 * ve ambiyans sürer. Alan takılıyken bir kez abone olunur.
 */
export function useYouTubeBackgroundPause() {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') pauseYouTubeForBackground();
    });
    return () => subscription.remove();
  }, []);
}
