import { useAppSelector } from '@/store/hooks';
import { useCallback } from 'react';
import { loadStoryMute, setStoryMute } from '../services/storyMutes';
import { trackStoryMute } from '../services/storyPageEvents';

/**
 * "Bu hikâyenin bildirimlerini kapat" (taşma menüsü, PR 4.6): durum store'da,
 * menü açılırken bir kez okunur (`load`), anahtar iyimser yazar (hatada geri alır).
 * `muted` undefined = henüz okunmadı (anahtar pasif).
 */
export function useStoryMute(storyId: string) {
  const muted = useAppSelector(state => state.authorSchedule.muted[storyId]);
  const load = useCallback(() => void loadStoryMute(storyId), [storyId]);
  const toggle = useCallback((next: boolean) => {
    trackStoryMute(next);
    void setStoryMute(storyId, next);
  }, [storyId]);
  return { muted, load, toggle };
}
