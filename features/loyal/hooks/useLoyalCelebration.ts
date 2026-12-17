import type { CardSpec } from '@/features/sharecards/types';
import { getStoryById } from '@/features/story/services/storyReads';
import { useAppSelector } from '@/store/hooks';
import { logger } from '@/utils/logger';
import { useEffect, useMemo, useState } from 'react';

/**
 * "Sadık Okur oldun" (#57): `loyal_reader` bildiriminden. Kart okurun adını ve
 * hikâyenin kapağını taşır; kapak hikâye dokümanından bir kez okunur (gelene
 * kadar kart kapaksız çizilir). `celebration_view` CelebrationScreen'de sayılır.
 */
export function useLoyalCelebration(storyId: string, storyTitle: string): CardSpec | null {
  const reader = useAppSelector(state => state.auth.user?.displayName || state.auth.user?.username || '');
  const [story, setStory] = useState<{ title: string; coverImage?: string } | null>(null);

  useEffect(() => {
    if (!storyId) return;
    const lifecycle = { active: true };
    getStoryById(storyId)
      .then(loaded => {
        if (lifecycle.active && loaded) setStory({ title: loaded.title, coverImage: loaded.coverImage || undefined });
      })
      .catch(error => logger.debug('Loyal celebration story unavailable:', error));
    return () => {
      lifecycle.active = false;
    };
  }, [storyId]);

  return useMemo(() => {
    const title = story?.title || storyTitle;
    if (!storyId || !title) return null;
    return { kind: 'loyal', story: { id: storyId, title, coverImage: story?.coverImage }, reader };
  }, [reader, story, storyId, storyTitle]);
}
