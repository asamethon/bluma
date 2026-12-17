import { useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';
import { ensureLoyalReaders } from '../services/loyalActions';
import { showsInLoyalReaders } from '../services/loyalVisibility';
import { viewerStanding } from '../utils/standing';
import { useLoyalEnabled } from './useLoyalEnabled';

/**
 * Hikâyenin Sadık Okurları + izleyicinin durumu. Yetişkin hikâyede liste yok
 * (karar §12-6): istek de atılmaz. Liste store'da 1 saat geçerli.
 */
export function useLoyalReaders(story: { id: string; authorId?: string; adult: boolean }) {
  const enabled = useLoyalEnabled() && !story.adult;
  const userId = useAppSelector(state => state.auth.user?.id ?? null);
  const hidden = useAppSelector(state => !showsInLoyalReaders(state.auth.user?.showInLoyalReaders));
  const entry = useAppSelector(state => state.loyal.lists[story.id]);
  const { id, authorId } = story;

  useEffect(() => {
    // Akış servisinden okuma; sonuç store'a yazılır, bir saat içinde tekrar okunmaz.
    if (enabled) void ensureLoyalReaders(id, { authorId });
  }, [authorId, enabled, id]);

  const list = enabled ? entry?.list ?? null : null;
  const isAuthor = !!userId && userId === authorId;
  return {
    enabled,
    status: entry?.status ?? 'loading',
    readers: list?.readers ?? [],
    isAuthor,
    standing: viewerStanding(list?.me, { signedIn: !!userId, isAuthor, hidden }),
  };
}
