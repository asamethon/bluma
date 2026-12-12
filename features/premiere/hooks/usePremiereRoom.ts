import { useAppSelector } from '@/store/hooks';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { premiereActions } from '../services/premiereActions';
import { trackPremiereJoin, type JoinSource } from '../services/premiereEvents';
import { viewerKey } from '../services/viewerKey';
import { usePremiereMessages } from './usePremiereMessages';

/** Oturumda girişi ölçülmüş odalar: geri dönüş/odak yeniden sayılmaz. */
const joined = new Set<string>();
const SOURCES: readonly JoinSource[] = ['chapter_end', 'banner', 'feed', 'notification'];

/**
 * Oda ekranının verisi: odak kazanınca görünüm yeniden okunur (kilit açılmış
 * olabilir), mesajlar açık odada yoklanır, kapalı odada bir kez okunur.
 * Giriş kaynağı (`src`) oturumda oda başına bir kez ölçülür.
 */
export function usePremiereRoom(chapterId: string, source?: string) {
  const entry = useAppSelector(state => state.premiere.rooms[chapterId]);
  const isGuest = useAppSelector(state => state.auth.isGuest || !state.auth.user?.id);

  useFocusEffect(useCallback(() => {
    if (isGuest || !chapterId) return;
    void premiereActions.loadRoom(chapterId, true);
    const src = SOURCES.find(item => item === source);
    if (src && !joined.has(viewerKey(chapterId))) {
      joined.add(viewerKey(chapterId));
      trackPremiereJoin(src);
    }
  }, [chapterId, isGuest, source]));

  const view = entry?.view ?? null;
  const mode = !view || view.state === 'locked' ? 'off' : view.state === 'open' ? 'live' : 'once';
  usePremiereMessages(chapterId, isGuest ? 'off' : mode);

  return { status: entry?.status ?? 'loading', view, isGuest };
}
