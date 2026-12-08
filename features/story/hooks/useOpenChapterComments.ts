import { useGuestGate } from '@/contexts/GuestContext';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';

/**
 * Bölüm yorumlarını açar (misafire giriş kapısı). Alt çubuğun yorum düğmesi ve
 * paragraf işaretleri kullanır; paragraf yorumları sayfası (PR 3.10) gelene
 * kadar işaret de bölüm yorumlarına gider.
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
