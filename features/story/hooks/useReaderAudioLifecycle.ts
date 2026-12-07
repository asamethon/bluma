import { useEffect } from 'react';
import { stopAllAmbience } from '../services/ambience/ambienceEngine';
import { leaveReaderAudioSession } from '../services/readerAudioSession';
import { stopSong } from '../services/song/appleMusicPlayback';

/**
 * Ses ömrü (karar §10-4): hikâye içinde bölümden bölüme şarkı ve ambiyans
 * sürer; hikâyeden çıkınca şarkı durur, ambiyans (ekran kapanınca ya da başka hikâyeye geçince) kısılarak
 * durur ve arka planda çalma kapanır. Uygulama arka plana geçince sürer.
 */
export function useReaderAudioLifecycle(storyId: string) {
  useEffect(() => () => {
    stopAllAmbience({ fade: true });
    stopSong();
    void leaveReaderAudioSession();
  }, [storyId]);
}
