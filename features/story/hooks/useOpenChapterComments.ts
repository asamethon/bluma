import { useGuestGate } from '@/contexts/GuestContext';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback } from 'react';

/**
 * Bölüm yorumlarını açar (misafire giriş kapısı): alt çubuğun yorum düğmesi.
 * Paragraf işaretleri okuyucu içindeki paragraf yorumları sayfasını açar (PR 3.10).
 */
export function useOpenChapterComments(storyId: string, chapterIndex: number, chapterId: string | null) {
  const router = useRouter();
  const { requireAuth } = useGuestGate();
  return useCallback(() => {
    if (!requireAuth('comment')) return;
    const id = chapterId ? `&chapterId=${encodeURIComponent(chapterId)}` : '';
    router.push(`/story/${storyId}/comments?chapter=${chapterIndex}${id}` as never);
  }, [chapterId, chapterIndex, requireAuth, router, storyId]);
}
