import { getStoryById } from '@/features/story/services/storyReads';
import { parseCommentStats } from '@/features/story/utils/chapterExtras';
import { paragraphKeys } from '@/features/story/utils/paragraphKey';
import { buildReaderParagraphs } from '@/features/story/utils/readerContent';
import { store } from '@/store';
import { momentReceived } from '@/store/slices/premiereSlice';
import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import type { PremiereMoment } from '../types';
import { pickMoment } from '../utils/moment';

/**
 * Özetin Firestore'dan gelen parçaları (§4: sunucu değil istemci okur): bölüm
 * yorum sayısı (`chapterStats.commentsCount`) ve en çok konuşulan an — en
 * yüksek paragraf yorumu sayacı; yoksa sohbette en çok anılan paragraf.
 * İki okuma (bölüm metni + sayaçlar), özet her açıldığında; sonuç store'da.
 */
export async function loadPremiereMoment(storyId: string, chapterId: string,
  chat: { paragraphKey: string; messages: number } | null) {
  try {
    const story = await getStoryById(storyId);
    const index = story?.chapterIds?.indexOf(chapterId) ?? -1;
    const db = getFirestore();
    const [chapter, stats] = await Promise.all([
      index >= 0 ? getDoc(doc(db, 'stories', storyId, 'chapters', String(index))) : Promise.resolve(null),
      getDoc(doc(db, 'stories', storyId, 'chapterStats', chapterId)),
    ]);
    const parsed = parseCommentStats(stats.data());
    const content = chapter?.data()?.content;
    const lines = typeof content === 'string'
      ? buildReaderParagraphs(content, false).paragraphs.flatMap(paragraph => paragraph.split('\n'))
      : [];
    const moment: PremiereMoment = {
      comments: parsed.commentsCount,
      top: pickMoment(lines, paragraphKeys(lines), parsed.paragraphCounts, chat),
    };
    store.dispatch(momentReceived({ chapterId, moment }));
  } catch (error) {
    logger.warn('Prömiyer anı okunamadı', error);
  }
}
