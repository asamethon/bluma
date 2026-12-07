import {
  musicKit,
  type MusicAuthorization,
  type MusicPlaybackStatus,
  type MusicProgress,
  type MusicSubscriptionStatus,
} from '@/modules/bluma-music-kit';
import { useEffect, useState } from 'react';

/** Sabit test şarkısı: Erik Satie, Gymnopédie No. 1 (Apple Music katalog kimliği). */
export const TEST_SONG = { id: '847718927', title: 'Gymnopédie No. 1', artist: 'Erik Satie' };

/**
 * Apple Music testi: yetki, abonelik, bölge kontrolü (`canPlay`), tam çalma ve
 * konum/süre. 30 sn önizleme fon müziği olarak kullanılmaz (karar §0-3).
 */
export function useMusicTest() {
  const [auth, setAuth] = useState<MusicAuthorization>('unknown');
  const [subscription, setSubscription] = useState<MusicSubscriptionStatus | null>(null);
  const [status, setStatus] = useState<MusicPlaybackStatus>('stopped');
  const [canPlay, setCanPlay] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<MusicProgress>({ time: 0, duration: 0 });
  const [error, setError] = useState<string | null>(null);
  const playing = status === 'playing';

  // Dış sistem aboneliği: MusicKit oynatıcı durumu ve açılıştaki yetki/abonelik okuması.
  useEffect(() => {
    void musicKit.authorizationStatus().then(setAuth);
    void musicKit.subscriptionStatus().then(setSubscription);
    return musicKit.onPlaybackStateChange(setStatus);
  }, []);

  // Dış sistem: çalarken saniyede bir konum (MusicBar ilerleme çizgisinin kaynağı).
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => void musicKit.progress().then(setProgress), 1000);
    return () => clearInterval(timer);
  }, [playing]);

  const run = async (task: () => Promise<void>) => {
    setError(null);
    try {
      await task();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const requestAuth = () => run(async () => {
    setAuth(await musicKit.requestAuthorization());
    setSubscription(await musicKit.subscriptionStatus());
  });

  const checkRegion = () => run(async () => setCanPlay(await musicKit.canPlay(TEST_SONG.id)));

  const play = () => run(async () => {
    const current = await musicKit.subscriptionStatus();
    setSubscription(current);
    if (!current.canPlayCatalogContent) throw new Error('Abonelik yok: okuyucu bu durumda YouTube yoluna geçer.');
    await musicKit.play(TEST_SONG.id);
  });

  const pause = () => run(() => musicKit.pause());
  const stop = () => run(() => musicKit.stop());

  return { auth, subscription, status, canPlay, progress, playing, error, requestAuth, checkRegion, play, pause, stop };
}

export type MusicTest = ReturnType<typeof useMusicTest>;
