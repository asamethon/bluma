import i18n from '@/i18n';
import { Alert } from 'react-native';
import { deleteChapterExtras } from '../services/chapterExtrasWrites';
import { unpublishChapter } from '../services/chapterUnpublish';
import { discardScheduledChapter } from '../services/scheduledChapters';
import type { StudioChapter } from '../utils/chapterContent';

type Options = {
  storyId: string;
  chapter: StudioChapter;
  /** Yayındaki bölümler (editör açılırken okunan hâl). */
  published: StudioChapter[];
  /** Silme onaylandı ve (yayındaysa) bölüm yayından kalktı: taslaktan çıkar. */
  onRemoved: (wasPublished: boolean) => void;
};

/**
 * Editörde "Bölümü sil". Yayındaki bölüm HEMEN yayından kalkar (3.0.1'deki gibi
 * sonraki "Yayınla"yı beklemez); uyarı geri alınamayacağını ve yorumlarıyla
 * eklerinin de silineceğini söyler. Planlı bölümün planı kapanır; yayında
 * olmayan bölümün ekleri hemen silinir.
 */
export function confirmChapterDelete({ storyId, chapter, published, onRemoved }: Options) {
  const isPublished = !chapter.schedule && published.some(item => item.id === chapter.id);
  if (isPublished && published.length <= 1) {
    Alert.alert(i18n.t('studio.cannotDeleteTitle'), i18n.t('studio.cannotDeleteMessage'));
    return;
  }
  const remove = async () => {
    if (chapter.schedule) void discardScheduledChapter(storyId);
    else if (!isPublished) void deleteChapterExtras(storyId, chapter.id);
    else {
      const result = await unpublishChapter(storyId, chapter.id);
      if (!result.success) {
        Alert.alert(i18n.t('studio.deletePublishedFailed'), result.error);
        return;
      }
    }
    onRemoved(isPublished);
  };
  Alert.alert(
    i18n.t('studio.deleteChapterTitle'),
    i18n.t(isPublished ? 'studio.deletePublishedChapterMessage' : 'studio.deleteChapterMessage'),
    [
      { text: i18n.t('common.cancel'), style: 'cancel' },
      { text: i18n.t('common.delete'), style: 'destructive', onPress: () => { void remove(); } },
    ],
  );
}
