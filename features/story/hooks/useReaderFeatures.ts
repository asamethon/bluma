import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { useAppSelector } from '@/store/hooks';
import { Platform } from 'react-native';
import { appleMusicUsable } from '../services/song/appleMusicClient';

/**
 * Okuyucunun v4 parçalarından hangileri açık. Her biri uzak bayrağıyla açılır;
 * iç build'de "Okuyucu demo verisi" açıkken bayraktan bağımsız görünür ki
 * editör ve deploy gelmeden cihazda denenebilsin. Apple Music yolu yalnız
 * iOS'ta ve modül binary'deyse (ya da Native testler'de sahte durum seçiliyse).
 */
export function useReaderFeatures() {
  const demo = useAppSelector(state => state.readerExtras.demo) && isInternalBuild;
  const song = useAppSelector(state => state.flags.values.chapterSong) || demo;
  const ambience = useAppSelector(state => state.flags.values.ambience) || demo;
  const paragraphComments = useAppSelector(state => state.flags.values.paragraphComments) || demo;
  const appleMusicFlag = useAppSelector(state => state.flags.values.appleMusic) || demo;
  const fake = useAppSelector(state => state.readerSong.appleMusicFake);
  return {
    song,
    ambience,
    paragraphComments,
    appleMusic: song && appleMusicFlag && appleMusicUsable(Platform.OS, fake),
  };
}
