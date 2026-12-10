import type { Comment } from '@/types';
import { useEffect, useMemo, useState } from 'react';
import { loadChapterTexts } from '../services/chapterLines';
import {
  hiddenParagraphComment,
  liveParagraphLink,
  livenessFrom,
  paragraphChapterIds,
  type ChapterText,
} from '../utils/paragraphComments';
import { useParagraphCommentsEnabled } from './useReaderFeatureGates';

type Loaded = { storyId: string; texts: ReadonlyMap<string, ChapterText> };

/**
 * Genel yorum listesinde hangi paragraf yorumlarının gizleneceği (karar §10-9):
 * listede YÜKLÜ yorumların bölümlerinin satırları okunur (önbellekli, bkz.
 * services/chapterLines), rotadan bağımsız. Okuma sürerken o bölümün paragraf
 * yorumları gizli. Paragraf yorumları kapalıysa (bayrak ya da okurun ayarı)
 * hepsi alıntısıyla görünür: işaret yoksa tek görüldükleri yer burası.
 */
export function useParagraphCommentVisibility(storyId: string, comments: readonly Comment[]) {
  const enabled = useParagraphCommentsEnabled();
  const ids = useMemo(() => paragraphChapterIds(comments).join(','), [comments]);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!enabled || !ids) return undefined;
    const lifecycle = { active: true };
    void loadChapterTexts(storyId, ids.split(',')).then(texts => {
      if (lifecycle.active) setLoaded({ storyId, texts });
    });
    return () => { lifecycle.active = false; };
  }, [enabled, ids, storyId]);

  const texts = loaded?.storyId === storyId ? loaded.texts : null;
  const live = useMemo(() => (texts ? livenessFrom(texts, comments) : null), [comments, texts]);
  // İlk okuma bitti mi: liste bir kez yeniden kurulur (bkz. CommentsScreen), sonradan
  // listenin başına eklenen kaybolmuş-satır yorumu görünür konum korumasıyla gizlenmesin.
  const settled = !enabled || !ids || live !== null;
  return useMemo(() => ({
    settled,
    hidden: (comment: Comment) => enabled && hiddenParagraphComment(comment, live),
    /** Satırı yerinde duran paragraf yorumunun okuyucudaki yeri (yönlendirme için). */
    linkOf: (comment: Comment) => (enabled ? liveParagraphLink(comment, live) : null),
  }), [enabled, live, settled]);
}
