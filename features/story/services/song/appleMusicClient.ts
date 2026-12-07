import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { isMusicKitAvailable, musicKit } from '@/modules/bluma-music-kit';
import { store } from '@/store';
import type { AppleMusicFake } from '@/store/slices/readerSongSlice';
import { fakeMusicKit } from './fakeMusicKit';

/** Sahte durum seçiliyse (yalnız iç build) sahte istemci, değilse gerçek MusicKit. */
export const appleMusicFaked = () => isInternalBuild && store.getState().readerSong.appleMusicFake !== 'off';

export const appleMusicClient = () => (appleMusicFaked() ? fakeMusicKit : musicKit);

/** Apple Music yolu bu cihazda kullanılabilir mi (iOS + modül, ya da sahte durum). */
export const appleMusicUsable = (os: string, fake: AppleMusicFake) => (
  (isInternalBuild && fake !== 'off') || (os === 'ios' && isMusicKitAvailable)
);
