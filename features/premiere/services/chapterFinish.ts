import { FeedApiError } from '@/features/feed/services/feedHttp';
import { store } from '@/store';
import { firstReaderAwarded } from '@/store/slices/premiereSlice';
import { logger } from '@/utils/logger';
import { premiereActions } from './premiereActions';
import { premiereApi } from './premiereApi';
import { trackFirstReaderShare } from './premiereEvents';
import { viewerKey } from './viewerKey';

/** Bu oturumda bitiş sinyali gönderilmiş kişi+bölümler (bölüm başına bir kez, §4). */
const sent = new Set<string>();

/**
 * Bölüm bitişi (`POST /v1/chapters/:id/finish`): okuyucu bölüm sonuna gelince,
 * beklenmeden. Prömiyer penceresinde ilk 50'deyse sıra döner → İlk okurlar
 * sayfası. Oda önbellekteyse (kilitli görülmüş) yeniden okunur: kilit açılır.
 */
export function signalChapterFinish(storyId: string, chapterId: string) {
  const key = viewerKey(chapterId);
  if (sent.has(key)) return;
  sent.add(key);
  premiereApi.finish(chapterId, storyId).then(result => {
    if (result.firstReaderRank) {
      store.dispatch(firstReaderAwarded({ storyId, chapterId, rank: result.firstReaderRank }));
      trackFirstReaderShare('shown');
    }
    if (store.getState().premiere.rooms[chapterId]) void premiereActions.loadRoom(chapterId);
  }).catch(error => {
    // Ağ/sunucu hatasında bir sonraki gelişte yeniden denensin; 4xx kalıcıdır.
    if (!(error instanceof FeedApiError) || error.status === 0 || error.status >= 500) sent.delete(key);
    logger.debug('Bölüm bitişi gönderilemedi', error);
  });
}
