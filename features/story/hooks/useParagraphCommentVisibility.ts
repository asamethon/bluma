import type { Comment } from '@/types';
import { useEffect, useMemo, useState } from 'react';
import { loadChaptersLiveness } from '../services/paragraphComments';
import { hiddenParagraphComment, liveParagraphLink, paragraphChapterIds, type ChapterLiveness } from '../utils/paragraphComments';
import { useParagraphCommentsEnabled } from './useReaderFeatureGates';

type Loaded = { storyId: string; ids: string; live: ChapterLiveness };

/**
 * Genel yorum listesinde hangi paragraf yorumlarının gizleneceği (karar §10-9):
 * listedeki her paragraf yorumunun KENDİ bölümünün metni okunur, rotadan
 * bağımsız (okuyucu, hikâye sayfası, bildirim aynı sonucu verir). Okuma
 * sürerken paragraf yorumları gizli; yeni bölüm eklenince eski sonuç korunur,
 * yalnız yeni bölümün yorumları yüklenene kadar gizli kalır.
 * Paragraf yorumları kapalıysa (bayrak ya da okurun ayarı) hepsi alıntısıyla görünür:
 * işaret yoksa tek görüldükleri yer burası.
 */
export function useParagraphCommentVisibility(storyId: string, comments: readonly Comment[]) {
  const enabled = useParagraphCommentsEnabled();
  const ids = useMemo(() => paragraphChapterIds(comments).join(','), [comments]);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!enabled || !ids) return undefined;
    const lifecycle = { active: true };
    void loadChaptersLiveness(storyId, ids.split(',')).then(live => {
      if (lifecycle.active) setLoaded({ storyId, ids, live });
    });
    return () => { lifecycle.active = false; };
  }, [enabled, ids, storyId]);

  const live = loaded?.storyId === storyId ? loaded.live : null;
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
