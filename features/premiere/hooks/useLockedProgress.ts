import { readingProgressActions } from '@/features/story/services/readingProgress';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * Kilitli odadaki "%62 okudun": okuma ilerlemesinden (istemcide, §4). Kayıt
 * bu bölümdeyse kaydırma oranı, sonraki bir bölümdeyse tamamı, yoksa 0.
 * Odak kazanınca yeniden okunur (okuyucudan dönüş).
 */
export function useLockedProgress(storyId: string, chapterId: string, chapterNumber: number) {
  const [ratio, setRatio] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!storyId) return undefined;
    const state = { active: true };
    void readingProgressActions.getReadingProgress(storyId).then(saved => {
      if (!state.active || !saved) return;
      const index = chapterNumber - 1;
      if (saved.chapterId === chapterId || (!saved.chapterId && saved.chapterIndex === index)) {
        setRatio(saved.scrollRatio ?? 0);
      } else if (index >= 0 && saved.chapterIndex > index) setRatio(1);
    }).catch(() => {});
    return () => {
      state.active = false;
    };
  }, [chapterId, chapterNumber, storyId]));

  return ratio;
}
