import { musicKit, type MusicAuthorization, type MusicPlaybackStatus, type MusicSubscriptionStatus } from '@/modules/bluma-music-kit';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useState } from 'react';

/** Sabit test şarkısı: Erik Satie, Gymnopédie No. 1 (Apple Music katalog kimliği). */
export const TEST_SONG = { id: '847718927', title: 'Gymnopédie No. 1', artist: 'Erik Satie' };

type Mode = 'musickit' | 'preview' | null;

/** 30 sn önizleme adresi iTunes lookup'tan çalışma anında alınır (adres kalıcı değil). */
async function previewUrl(): Promise<string | null> {
  const response = await fetch(`https://itunes.apple.com/lookup?id=${TEST_SONG.id}&country=tr`);
  const json = (await response.json()) as { results?: { previewUrl?: string }[] };
  return json.results?.[0]?.previewUrl ?? null;
}

/** Apple Music testi: yetki, abonelik, tam çalma (MusicKit) ya da abonelik yoksa önizleme. */
export function useMusicTest() {
  const [auth, setAuth] = useState<MusicAuthorization>('unknown');
  const [subscription, setSubscription] = useState<MusicSubscriptionStatus | null>(null);
  const [status, setStatus] = useState<MusicPlaybackStatus>('stopped');
  const [mode, setMode] = useState<Mode>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = useAudioPlayer(null);
  const previewStatus = useAudioPlayerStatus(preview);

  // Dış sistem aboneliği: MusicKit oynatıcı durumu ve açılıştaki yetki/abonelik okuması.
  useEffect(() => {
    void musicKit.authorizationStatus().then(setAuth);
    void musicKit.subscriptionStatus().then(setSubscription);
    return musicKit.onPlaybackStateChange(setStatus);
  }, []);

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

  const play = () => run(async () => {
    const current = await musicKit.subscriptionStatus();
    setSubscription(current);
    if (auth === 'authorized' && current.canPlayCatalogContent) {
      preview.pause();
      setMode('musickit');
      await musicKit.play(TEST_SONG.id);
      return;
    }
    const url = await previewUrl();
    if (!url) throw new Error('Önizleme adresi bulunamadı');
    setMode('preview');
    preview.replace({ uri: url });
    preview.play();
  });

  const pause = () => run(async () => {
    if (mode === 'preview') preview.pause();
    else await musicKit.pause();
  });

  const stop = () => run(async () => {
    preview.pause();
    void preview.seekTo(0);
    await musicKit.stop();
    setMode(null);
  });

  const playing = mode === 'preview' ? previewStatus.playing : status === 'playing';
  return { auth, subscription, status, previewStatus, mode, playing, error, requestAuth, play, pause, stop };
}

export type MusicTest = ReturnType<typeof useMusicTest>;
