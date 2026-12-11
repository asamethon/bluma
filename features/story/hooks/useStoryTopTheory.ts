import { ensureProgress } from '@/features/feed/services/spoilerProgress';
import { useFlag } from '@/features/flags/hooks/useFlag';
import { useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';
import { loadTopTheory } from '../services/storyPageSections';

/**
 * Hikâye sayfasının Teoriler bölümü (`feed` bayrağı): en çok beğenilen teori,
 * okurun vardığı bölüme kadar. Önce cihazdaki okuma ilerlemesi (Teoriler
 * ekranıyla ortak spoiler kaydı), sonra Akış servisinden tek okuma.
 */
export function useStoryTopTheory(storyId: string) {
  const enabled = useFlag('feed');
  const reached = useAppSelector(state => state.spoiler.reached[storyId]);
  // Okur ilerleyince yeni seçim gelene kadar öncekisi görünür (daha az açık, spoiler değil).
  const theory = useAppSelector(state => state.storyPage.topTheory[storyId]?.theory);

  useEffect(() => {
    // Dış veriye tek seferlik okumalar; ikisi de idempotent.
    if (!enabled) return;
    if (reached === undefined) void ensureProgress(storyId);
    else void loadTopTheory(storyId, reached);
  }, [enabled, reached, storyId]);

  return enabled ? theory ?? null : null;
}
