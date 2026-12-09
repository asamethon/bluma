import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { useAppSelector } from '@/store/hooks';
import { useEffect, useState } from 'react';
import { loadLiveAnchors } from '../services/paragraphComments';

type Live = { key: string; anchors: ReadonlySet<string> | 'unknown' };

/**
 * Bölüm yorumlarında hangi paragraf yorumlarının gizleneceği (docs/V4-FAZ3-PLANI.md §4-5):
 * paragrafı yerinde duranlar okuyucudaki işaretinde, burada görünmez.
 * Döner: çapa kümesi · null (yükleniyor: paragraf yorumları gizli) · 'unknown'
 * (bölüm seçili değil, paragraf yorumları kapalı ya da okunamadı: hepsi alıntıyla görünür).
 */
export function useLiveParagraphAnchors(storyId: string, chapterIndex: number | undefined, chapterId: string | undefined) {
  const flag = useAppSelector(state => state.flags.values.paragraphComments);
  const demo = useAppSelector(state => state.readerExtras.demo) && isInternalBuild;
  const enabled = (flag || demo) && chapterIndex !== undefined && !!chapterId;
  const key = `${storyId}:${chapterIndex}:${chapterId}`;
  const [live, setLive] = useState<Live | null>(null);

  useEffect(() => {
    if (!enabled || chapterIndex === undefined || !chapterId) return undefined;
    const lifecycle = { active: true };
    void loadLiveAnchors(storyId, chapterIndex, chapterId).then(anchors => {
      if (lifecycle.active) setLive({ key, anchors: anchors ?? 'unknown' });
    });
    return () => { lifecycle.active = false; };
  }, [chapterId, chapterIndex, enabled, key, storyId]);

  if (!enabled) return 'unknown' as const;
  return live?.key === key ? live.anchors : null;
}
