import { useAppSelector } from '@/store/hooks';
import { useMemo, useState } from 'react';
import { pickAuthors } from '../utils/authorSuggestions';
import { useStoryRanking } from './useStoryRanking';

/**
 * Boş Takip'teki yazar önerileri. Takip edilenler ekran açıldığı andaki
 * listeden dışlanır: burada takip edilen yazar satırdan kaybolmaz,
 * "Takiptesin"e döner.
 */
export function useAuthorSuggestions() {
  const userId = useAppSelector(s => s.auth.user?.id);
  const followingIds = useAppSelector(s => s.privacy.followingIds);
  const [excluded] = useState(() => new Set(followingIds));
  const { recommended, popular } = useStoryRanking(true);

  return useMemo(
    () => pickAuthors([...recommended, ...popular], { exclude: excluded, ownId: userId }),
    [excluded, popular, recommended, userId],
  );
}
