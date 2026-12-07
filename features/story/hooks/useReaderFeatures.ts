import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { isMusicKitAvailable } from '@/modules/bluma-music-kit';
import { useAppSelector } from '@/store/hooks';
import { Platform } from 'react-native';

/**
 * Okuyucunun v4 parçalarından hangileri açık. Her biri uzak bayrağıyla açılır;
 * iç build'de "Okuyucu demo verisi" açıkken bayraktan bağımsız görünür ki
 * editör ve deploy gelmeden cihazda denenebilsin. Apple Music yolu demo ile
 * açılmaz (çalma PR 3.7'de); yalnız iOS'ta ve modül binary'deyse.
 */
export function useReaderFeatures() {
  const demo = useAppSelector(state => state.readerExtras.demo) && isInternalBuild;
  const song = useAppSelector(state => state.flags.values.chapterSong) || demo;
  const ambience = useAppSelector(state => state.flags.values.ambience) || demo;
  const paragraphComments = useAppSelector(state => state.flags.values.paragraphComments) || demo;
  const appleMusicFlag = useAppSelector(state => state.flags.values.appleMusic);
  return {
    song,
    ambience,
    paragraphComments,
    appleMusic: song && appleMusicFlag && Platform.OS === 'ios' && isMusicKitAvailable,
  };
}
