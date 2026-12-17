import { getStoryById } from '@/features/story/services/storyReads';
import type { Story } from '@/types';
import { logger } from '@/utils/logger';
import { useEffect, useState } from 'react';
import { loadDistinctReaders } from '../services/authorStats';

type Stats = { story: Story | null; readers: number | null; status: 'loading' | 'ready' | 'error' };

/**
 * Yazar istatistikleri: hikâye dokümanı (Okunma, Yorum) ve farklı okur sayısı.
 * Ekran açılışında bir kez okunur; yazar sayıyı tazelemek için geri dönüp açar.
 */
export function useAuthorStats(storyId: string): Stats {
  const [state, setState] = useState<Stats>({ story: null, readers: null, status: 'loading' });

  useEffect(() => {
    const lifecycle = { active: true };
    Promise.all([
      getStoryById(storyId),
      loadDistinctReaders(storyId).catch(error => {
        logger.debug('Distinct readers unavailable:', error);
        return null;
      }),
    ])
      .then(([story, readers]) => {
        if (lifecycle.active) setState({ story, readers, status: story ? 'ready' : 'error' });
      })
      .catch(error => {
        logger.debug('Author stats unavailable:', error);
        if (lifecycle.active) setState({ story: null, readers: null, status: 'error' });
      });
    return () => {
      lifecycle.active = false;
    };
  }, [storyId]);

  return state;
}
