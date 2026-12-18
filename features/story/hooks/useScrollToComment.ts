import { useCallback, useEffect, useState, type RefObject } from 'react';
import { Keyboard } from 'react-native';
import { scrollListTo } from '../utils/commentAuthor';
import type { ThreadRow } from '../utils/commentThreads';

type List = Parameters<typeof scrollListTo>[0];

/**
 * Yorum listesinde kaydırma: bildirimden gelinen yoruma bir kez (liste süzme bitince
 * yeniden kurulur, bkz. CommentsScreen `key`) ve Yanıtla'ya basılan satıra (klavye açılınca).
 */
export function useScrollToComment(listRef: RefObject<List>, rows: readonly ThreadRow[], targetId: string | null, settled: boolean) {
  const [scrolledTo, setScrolledTo] = useState<string | null>(null);
  const index = targetId ? rows.findIndex(row => row.type !== 'toggle' && row.comment.id === targetId) : -1;

  useEffect(() => {
    if (!targetId || !settled || index < 0 || scrolledTo === targetId) return;
    requestAnimationFrame(() => scrollListTo(listRef.current, index));
    setScrolledTo(targetId);
  }, [index, listRef, scrolledTo, settled, targetId]);

  return useCallback((commentId: string) => {
    const at = rows.findIndex(row => row.type !== 'toggle' && row.comment.id === commentId);
    if (at < 0) return;
    if (Keyboard.isVisible()) {
      scrollListTo(listRef.current, at);
      return;
    }
    // Klavye listeyi daraltır: kaydırma o yerleşince yapılır.
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      subscription.remove();
      scrollListTo(listRef.current, at);
    });
    setTimeout(() => subscription.remove(), 1500);
  }, [listRef, rows]);
}
