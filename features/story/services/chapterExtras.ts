import { createSingleFlight } from '@/lib/singleFlight';
import { store } from '@/store';
import { setChapterExtras } from '@/store/slices/readerExtrasSlice';
import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import { parseChapterExtras } from '../utils/chapterExtras';

const singleFlight = createSingleFlight<void>();

/**
 * Bölümün ekleri (`stories/{storyId}/chapterExtras/{chapterId}`): bölüm
 * açılınca tek `getDoc`, dinleyici yok. Sonuç bölüm kimliğine göre store'da
 * tutulur; aynı bölüm için ikinci istek yapılmaz. Çevrimdışıyken Firestore'un
 * kendi önbelleğinden gelir. Okunamazsa ek yok sayılır (okuyucu bugünkü gibi).
 */
export function loadChapterExtras(storyId: string, chapterId: string) {
  if (store.getState().readerExtras.byChapter[chapterId]) return Promise.resolve();
  return singleFlight(chapterId, async () => {
    try {
      const snapshot = await getDoc(doc(getFirestore(), 'stories', storyId, 'chapterExtras', chapterId));
      store.dispatch(setChapterExtras({ chapterId, extras: parseChapterExtras(snapshot.data()) }));
    } catch (error) {
      logger.debug('Chapter extras unavailable:', error);
    }
  });
}
