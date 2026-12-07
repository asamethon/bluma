import { enterReaderAudioSession, leaveReaderAudioSession } from '@/features/story/services/readerAudioSession';
import { useEffect } from 'react';

/**
 * Test ekranı açıkken okuyucunun ses oturumu kullanılır (playback,
 * mixWithOthers, arka planda çalar); ekrandan çıkınca arka plan çalma kapanır.
 */
export function useTestAudioSession() {
  // Dış sistem: uygulamanın ses oturumu.
  useEffect(() => {
    void enterReaderAudioSession();
    return () => {
      void leaveReaderAudioSession();
    };
  }, []);
}
