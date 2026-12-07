import { useEffect } from 'react';
import { stopAllAmbience } from '../services/ambience/ambienceEngine';
import { leaveReaderAudioSession } from '../services/readerAudioSession';

/**
 * Ses ömrü (karar §10-4): hikâye içinde bölümden bölüme ambiyans sürer;
 * hikâyeden çıkınca (ekran kapanınca ya da başka hikâyeye geçince) kısılarak
 * durur ve arka planda çalma kapanır. Uygulama arka plana geçince sürer.
 */
export function useReaderAudioLifecycle(storyId: string) {
  useEffect(() => () => {
    stopAllAmbience({ fade: true });
    void leaveReaderAudioSession();
  }, [storyId]);
}
