import { useAppSelector } from '@/store/hooks';
import { store } from '@/store';
import { setNowPlaying, setSongProgress, setSongStatus } from '@/store/slices/readerSongSlice';
import { useEffect } from 'react';
import { appleMusicClient } from '../services/song/appleMusicClient';

/**
 * Apple Music oynatıcısına abonelik (dış sistem): durum olayları store'a,
 * çalarken saniyede bir konum. Şarkı bitince ya da dışarıdan durunca bar kapanır.
 */
export function useAppleMusicSession() {
  const active = useAppSelector(state => state.readerSong.nowPlaying?.path === 'appleMusic');
  // Yalnız Apple Music: YouTube konumu kendi oynatıcısından gelir, burada ezilmez.
  const playing = useAppSelector(state => {
    const now = state.readerSong.nowPlaying;
    return now?.path === 'appleMusic' && now.status === 'playing';
  });
  const fake = useAppSelector(state => state.readerSong.appleMusicFake);

  useEffect(() => {
    if (!active) return;
    return appleMusicClient().onPlaybackStateChange(status => {
      if (status === 'playing') store.dispatch(setSongStatus('playing'));
      else if (status === 'paused' || status === 'interrupted') store.dispatch(setSongStatus('paused'));
      else if (status === 'stopped') store.dispatch(setNowPlaying(null));
    });
  }, [active, fake]);

  useEffect(() => {
    if (!playing) return;
    const tick = () => void appleMusicClient().progress().then(progress => store.dispatch(setSongProgress(progress)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [playing, fake]);
}
